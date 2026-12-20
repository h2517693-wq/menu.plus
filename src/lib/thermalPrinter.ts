import type {
  CloudPrintJob,
  CloudPrintJobOrderMeta,
  CustomerOrder,
  KitchenDepartment,
  Language,
  MenuCategory,
  MenuItem,
  OrderItemSnapshot,
  PrinterConfig,
  PrinterFontSize,
  PrinterPaperWidth,
  Restaurant,
} from '../types';
import { printNetworkEscPos, queueCloudPrintJob } from './api';

export interface WebUsbDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  opened: boolean;
  configuration?: {
    configurationValue: number;
    interfaces: {
      interfaceNumber: number;
      alternates: {
        alternateSetting: number;
        interfaceClass: number;
        endpoints: {
          endpointNumber: number;
          direction: 'in' | 'out';
          type: string;
        }[];
      }[];
    }[];
  };
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  releaseInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<unknown>;
}

interface NavigatorUsbLike {
  getDevices(): Promise<WebUsbDeviceLike[]>;
  requestDevice(options: { filters: Record<string, unknown>[] }): Promise<WebUsbDeviceLike>;
}

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  writable?: WritableStream<Uint8Array> | null;
}

interface NavigatorSerialLike {
  getPorts(): Promise<SerialPortLike[]>;
  requestPort(): Promise<SerialPortLike>;
}

export interface PrintBridgeDownloadOptions {
  serverUrl?: string;
  pairingToken?: string;
  restaurantId?: string;
  printerName?: string;
  ipAddress?: string;
  port?: number;
}

let cachedSerialPort: SerialPortLike | null = null;

export function getBrowserHardwarePrintSupport(): {
  webUsb: boolean;
  webSerial: boolean;
} {
  if (typeof navigator === 'undefined') {
    return { webUsb: false, webSerial: false };
  }
  return {
    webUsb: 'usb' in navigator,
    webSerial: 'serial' in navigator,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createSampleTestOrder(
  restaurant: Pick<Restaurant, 'id' | 'name' | 'nameEn' | 'currency'>,
  lang: Language
): CustomerOrder {
  const isAr = lang === 'ar';
  return {
    id: 'test_print_sample',
    orderNumber: 'TEST-001',
    restaurantId: restaurant.id,
    fulfillmentType: 'dine_in',
    status: 'new',
    customerName: isAr ? 'طلب تجريبي للطابعة' : 'Test Printer Check',
    customerPhone: '+966 50 000 0000',
    tableNumber: '01',
    deliveryNotes: isAr ? 'اختبار جودة الورق والقص التلقائي' : 'Paper alignment & auto-cut check',
    items: [
      {
        itemId: 'sample_1',
        name: 'ستيك واغيو مشوي',
        nameEn: 'Grilled Wagyu Steak',
        quantity: 2,
        unitPrice: 40,
        discountPercent: 10,
        finalUnitPrice: 36,
        lineTotal: 72,
      },
      {
        itemId: 'sample_2',
        name: 'عصير ليمون ونعناع',
        nameEn: 'Mint Lemonade',
        quantity: 1,
        unitPrice: 8,
        discountPercent: 0,
        finalUnitPrice: 8,
        lineTotal: 8,
      },
    ],
    subtotal: 88,
    totalDiscount: 8,
    deliveryFee: 0,
    grandTotal: 80,
    currency: restaurant.currency || '$',
    createdAt: new Date().toISOString(),
  };
}

export const KITCHEN_DEPARTMENT_PRESETS: Array<{
  name: string;
  nameEn: string;
  isCashier?: boolean;
}> = [
  { name: 'الساخن', nameEn: 'Hot Kitchen' },
  { name: 'المشاوي', nameEn: 'Grill' },
  { name: 'الفرن', nameEn: 'Oven' },
  { name: 'المقبلات', nameEn: 'Appetizers' },
  { name: 'البارد والسلطات', nameEn: 'Cold & Salads' },
  { name: 'الحلويات', nameEn: 'Desserts' },
  { name: 'العصائر والمشروبات', nameEn: 'Drinks & Juices' },
  { name: 'الكاشير', nameEn: 'Cashier', isCashier: true },
];

export const UNASSIGNED_DEPT_ID = 'kdept_unassigned';

export interface DepartmentTicket {
  key: string;
  department: KitchenDepartment;
  items: OrderItemSnapshot[];
  scopedOrder: CustomerOrder;
  isUnassigned?: boolean;
}

export function resolveItemKitchenDepartmentIds(
  line: Pick<OrderItemSnapshot, 'itemId' | 'categoryId' | 'kitchenDepartmentId'>,
  departments: KitchenDepartment[],
  catMap: Map<string, MenuCategory>,
  itemMap?: Map<string, MenuItem>
): string[] {
  const nonCashierDepts = departments.filter((d) => d && d.enabled !== false && !d.isCashier);
  const validDeptIds = new Set(nonCashierDepts.map((d) => d.id));
  if (validDeptIds.size === 0) return [];

  if (line.kitchenDepartmentId && validDeptIds.has(line.kitchenDepartmentId)) {
    return [line.kitchenDepartmentId];
  }
  const menuItem = itemMap?.get(line.itemId);
  if (menuItem?.kitchenDepartmentId && validDeptIds.has(menuItem.kitchenDepartmentId)) {
    return [menuItem.kitchenDepartmentId];
  }
  const effectiveCatId = line.categoryId || menuItem?.categoryId;
  const cat = effectiveCatId ? catMap.get(effectiveCatId) : undefined;
  if (cat?.kitchenDepartmentId && validDeptIds.has(cat.kitchenDepartmentId)) {
    return [cat.kitchenDepartmentId];
  }
  if (effectiveCatId) {
    const matched = nonCashierDepts
      .filter((d) => Array.isArray(d.categoryIds) && d.categoryIds.includes(effectiveCatId))
      .map((d) => d.id);
    if (matched.length > 0) return matched;
  }
  return [];
}

function buildScopedOrderForItems(order: CustomerOrder, items: OrderItemSnapshot[]): CustomerOrder {
  const subtotal = Number(
    items.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0).toFixed(2)
  );
  const lineTotalSum = Number(items.reduce((sum, l) => sum + l.lineTotal, 0).toFixed(2));
  const totalDiscount = Number(Math.max(0, subtotal - lineTotalSum).toFixed(2));
  return {
    ...order,
    items,
    subtotal,
    totalDiscount,
    deliveryFee: 0,
    grandTotal: lineTotalSum,
  };
}

export function buildDepartmentTicketsForOrder(
  order: CustomerOrder,
  departments: KitchenDepartment[] | undefined,
  categories: MenuCategory[] | undefined,
  menuItems: MenuItem[] | undefined,
  lang: Language,
  options?: {
    mode?: 'all' | 'cashier' | 'kitchen_only' | 'department' | 'reprint' | 'auto';
    departmentId?: string;
    includeUnassigned?: boolean;
    restaurantPrinterCfg?: PrinterConfig;
  }
): DepartmentTicket[] {
  const isAr = lang === 'ar';
  const mode = options?.mode || 'all';
  const includeUnassigned = options?.includeUnassigned !== false;
  const allActive = (Array.isArray(departments) ? departments : [])
    .filter((d) => d && d.enabled !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  if (order.items.length === 0) return [];

  if (mode === 'cashier') {
    const existingCashier = allActive.find((d) => d.isCashier);
    const pCfg = options?.restaurantPrinterCfg;
    const cashierDept: KitchenDepartment = existingCashier || {
      id: 'kdept_cashier_virtual',
      name: isAr ? 'الكاشير (الطلب الكامل)' : 'Cashier (Full Order)',
      nameEn: 'Cashier (Full Order)',
      printerName: pCfg?.printerName || (isAr ? 'طابعة الكاشير' : 'Cashier Printer'),
      ipAddress: pCfg?.ipAddress || undefined,
      port: pCfg?.port || 9100,
      paperWidth: pCfg?.paperWidth === '58mm' ? '58mm' : '80mm',
      copies: Math.max(1, Math.min(5, pCfg?.copies || 1)),
      ticketMode: 'customer',
      isCashier: true,
      autoPrint: true,
      categoryIds: [],
      enabled: true,
      sortOrder: 0,
    };
    return [
      {
        key: cashierDept.id,
        department: { ...cashierDept, isCashier: true, ticketMode: 'customer' },
        items: order.items,
        scopedOrder: order,
      },
    ];
  }

  if (allActive.length === 0) return [];

  const catMap = new Map<string, MenuCategory>();
  for (const c of categories || []) catMap.set(c.id, c);
  const itemMap = new Map<string, MenuItem>();
  for (const m of menuItems || []) itemMap.set(m.id, m);

  const nonCashierDepts = allActive.filter((d) => !d.isCashier);

  const targetDepts =
    mode === 'kitchen_only'
      ? nonCashierDepts
      : (mode === 'department' || mode === 'reprint') && options?.departmentId
      ? options.departmentId === UNASSIGNED_DEPT_ID
        ? []
        : allActive.filter((d) => d.id === options.departmentId)
      : mode === 'auto'
      ? allActive.filter((d) => d.autoPrint !== false)
      : allActive;

  const tickets: DepartmentTicket[] = [];
  const assignedLineIndexes = new Set<number>();

  // Track assignment across ALL active non-cashier departments so unassigned detection is accurate
  if (nonCashierDepts.length > 0) {
    order.items.forEach((line, idx) => {
      const ids = resolveItemKitchenDepartmentIds(line, allActive, catMap, itemMap);
      if (ids.length > 0) assignedLineIndexes.add(idx);
    });
  }

  for (const dept of targetDepts) {
    if (dept.isCashier) {
      tickets.push({
        key: `${dept.id}`,
        department: { ...dept, isCashier: true, ticketMode: 'customer' },
        items: order.items,
        scopedOrder: order,
      });
      continue;
    }

    const matchedItems = order.items.filter((line) =>
      resolveItemKitchenDepartmentIds(line, allActive, catMap, itemMap).includes(dept.id)
    );
    if (matchedItems.length === 0) continue;

    // Strictly enforce price-free kitchen tickets on ALL non-cashier departments
    tickets.push({
      key: `${dept.id}`,
      department: { ...dept, isCashier: false, ticketMode: 'kitchen' },
      items: matchedItems,
      scopedOrder: { ...order, items: matchedItems },
    });
  }

  // Never drop unassigned items silently when printing kitchen tickets!
  const wantsUnassigned =
    includeUnassigned &&
    ((mode === 'all' || mode === 'kitchen_only' || mode === 'reprint' || mode === 'auto') ||
      ((mode === 'department' || mode === 'reprint') && options?.departmentId === UNASSIGNED_DEPT_ID));

  if (wantsUnassigned) {
    const unassignedItems =
      nonCashierDepts.length > 0
        ? order.items.filter((_, idx) => !assignedLineIndexes.has(idx))
        : mode === 'kitchen_only'
        ? order.items
        : [];
    if (unassignedItems.length > 0) {
      const fallbackPaper: PrinterPaperWidth = allActive[0]?.paperWidth === '58mm' ? '58mm' : '80mm';
      const fallbackDept = allActive.find((d) => !d.isCashier) || allActive[0];
      tickets.push({
        key: UNASSIGNED_DEPT_ID,
        isUnassigned: true,
        department: {
          id: UNASSIGNED_DEPT_ID,
          name: isAr ? 'مطبخ عام (أصناف غير موزعة)' : 'General Kitchen (Unassigned)',
          nameEn: 'General Kitchen (Unassigned)',
          printerName: fallbackDept?.printerName || 'General Kitchen',
          ipAddress: fallbackDept?.ipAddress || undefined,
          port: fallbackDept?.port || 9100,
          paperWidth: fallbackPaper,
          copies: 1,
          ticketMode: 'kitchen',
          isCashier: false,
          autoPrint: true,
          categoryIds: [],
          enabled: true,
          sortOrder: 999,
        },
        items: unassignedItems,
        scopedOrder: { ...order, items: unassignedItems },
      });
    }
  }

  return tickets;
}

export function buildOrderMetaFromOrder(order: CustomerOrder): CloudPrintJobOrderMeta {
  return {
    fulfillmentType: order.fulfillmentType,
    tableNumber: order.tableNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    paymentMethod: order.paymentMethod,
    deliveryLocation: order.deliveryLocation,
    buildingName: order.buildingName,
    floorNumber: order.floorNumber,
    apartmentNumber: order.apartmentNumber,
    deliveryNotes: order.deliveryNotes,
    subtotal: order.subtotal,
    totalDiscount: order.totalDiscount,
    deliveryFee: order.deliveryFee,
    grandTotal: order.grandTotal,
    currency: order.currency,
    status: order.status,
    cancelledByName: order.cancelledByName,
    cancelledByRole: order.cancelledByRole,
    createdAt: order.createdAt,
  };
}

export function buildOrderFromCloudPrintJob(
  job: CloudPrintJob,
  restaurantInfo?: Pick<Restaurant, 'id' | 'currency'> | null
): CustomerOrder | null {
  if (!job.orderMeta || !Array.isArray(job.departmentItems) || job.departmentItems.length === 0) {
    return null;
  }
  const m = job.orderMeta;
  const items = job.departmentItems;
  const computedSub = items.reduce((s, l) => s + (l.unitPrice || 0) * (l.quantity || 1), 0);
  const computedTotal = items.reduce((s, l) => s + (l.lineTotal || 0), 0);
  return {
    id: job.orderId || job.id,
    orderNumber: job.orderNumber,
    restaurantId: job.restaurantId || restaurantInfo?.id || '',
    fulfillmentType: m.fulfillmentType || 'dine_in',
    status: m.status || 'accepted',
    customerName: m.customerName || 'Guest',
    customerPhone: m.customerPhone || '',
    tableNumber: m.tableNumber,
    deliveryLocation: m.deliveryLocation,
    buildingName: m.buildingName,
    floorNumber: m.floorNumber,
    apartmentNumber: m.apartmentNumber,
    paymentMethod: m.paymentMethod,
    deliveryNotes: m.deliveryNotes,
    items,
    subtotal: typeof m.subtotal === 'number' ? m.subtotal : Number(computedSub.toFixed(2)),
    totalDiscount:
      typeof m.totalDiscount === 'number'
        ? m.totalDiscount
        : Number(Math.max(0, computedSub - computedTotal).toFixed(2)),
    deliveryFee: typeof m.deliveryFee === 'number' ? m.deliveryFee : 0,
    grandTotal: typeof m.grandTotal === 'number' ? m.grandTotal : Number(computedTotal.toFixed(2)),
    currency: m.currency || restaurantInfo?.currency || '$',
    cancelledByName: m.cancelledByName,
    cancelledByRole: m.cancelledByRole,
    createdAt: m.createdAt || job.createdAt,
  };
}

function groupOrderItemsByDepartment(
  order: CustomerOrder,
  categories: MenuCategory[] | undefined,
  lang: Language
): Array<{ departmentName: string; items: CustomerOrder['items'] }> {
  const isAr = lang === 'ar';
  const catMap = new Map<string, MenuCategory>();
  for (const c of categories || []) {
    catMap.set(c.id, c);
  }
  const buckets = new Map<string, { departmentName: string; items: CustomerOrder['items'] }>();
  for (const line of order.items) {
    const cat = line.categoryId ? catMap.get(line.categoryId) : undefined;
    const key = cat?.id || '_other';
    const label = cat
      ? isAr
        ? cat.name
        : cat.nameEn || cat.name
      : isAr
      ? 'أصناف عامة'
      : 'General Kitchen';
    if (!buckets.has(key)) {
      buckets.set(key, { departmentName: label, items: [] });
    }
    buckets.get(key)!.items.push(line);
  }
  return Array.from(buckets.values());
}

function formatPaymentLabel(order: CustomerOrder, lang: Language): string {
  const isAr = lang === 'ar';
  return order.paymentMethod === 'card_pos'
    ? isAr
      ? 'بطاقة بنكية (جهاز POS)'
      : 'Bank Card (POS)'
    : isAr
    ? 'دفع كاش عند الاستلام'
    : 'Cash';
}

function formatFullDeliveryAddress(order: CustomerOrder, lang: Language): string {
  const isAr = lang === 'ar';
  const parts: string[] = [];
  if (order.deliveryLocation) parts.push(order.deliveryLocation);
  if (order.buildingName) parts.push(order.buildingName);
  if (order.floorNumber) parts.push(`${isAr ? 'طابق' : 'Floor'} ${order.floorNumber}`);
  if (order.apartmentNumber) parts.push(`${isAr ? 'شقة' : 'Apt'} ${order.apartmentNumber}`);
  return parts.join(' — ');
}

export function buildPlainReceiptText(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address'> &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  lang: Language,
  cfg?: Partial<PrinterConfig>,
  categories?: MenuCategory[]
): string {
  const isAr = lang === 'ar';
  const isCancelled = order.status === 'cancelled';
  const isKitchenTicket = cfg?.ticketMode === 'kitchen' || cfg?.showItemPrices === false;
  const showRestPhone = !isKitchenTicket && cfg?.showRestaurantPhone !== false;
  const showRestAddr = !isKitchenTicket && cfg?.showRestaurantAddress !== false;
  const showCustPhone = !isKitchenTicket && cfg?.showCustomerPhone !== false;
  const showPrices = !isKitchenTicket && cfg?.showItemPrices !== false;
  const showHeader = cfg?.showHeaderNote !== false && Boolean(cfg?.headerNote?.trim());
  const showFooter = !isKitchenTicket && cfg?.showFooterNote !== false;
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';
  const footerText = cfg?.footerNote?.trim()
    ? cfg.footerNote.trim()
    : isAr
    ? 'شكراً لزيارتكم — Menu Plus'
    : 'Thank you — Menu Plus';

  const lines: string[] = [];
  if (isCancelled) {
    lines.push('================================');
    lines.push(isAr ? '*** طلب ملغى / ORDER CANCELLED ***' : '*** ORDER CANCELLED ***');
    if (order.cancelledByName) {
      lines.push(
        isAr
          ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
          : `By ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`
      );
    }
    lines.push('================================');
  }
  lines.push(isAr ? restaurant.name : restaurant.nameEn);
  if (isKitchenTicket) {
    lines.push(
      cfg?.printerName
        ? `${isAr ? 'تذكرة قسم:' : 'DEPT TICKET:'} ${cfg.printerName}`
        : isAr
        ? 'تذكرة تحضير قسم (سادة)'
        : 'DEPARTMENT / KITCHEN TICKET'
    );
  }
  if (taxNum) {
    lines.push(`${isAr ? 'الرقم الضريبي TRN:' : 'TRN:'} ${taxNum}`);
  }
  if (showHeader && cfg?.headerNote) lines.push(cfg.headerNote.trim());
  if (showRestPhone && (restaurant.whatsappNumber || restaurant.phone)) {
    lines.push(restaurant.whatsappNumber || restaurant.phone);
  }
  if (showRestAddr && restaurant.address) lines.push(restaurant.address);
  lines.push('--------------------------------');
  lines.push(`${isAr ? 'طلب رقم' : 'Order'} #${order.orderNumber}${isCancelled ? (isAr ? ' [ملغى]' : ' [CANCELLED]') : ''}`);
  lines.push(`${new Date(order.createdAt).toLocaleString()}`);
  lines.push(
    showCustPhone
      ? `${isAr ? 'العميل:' : 'Customer:'} ${order.customerName} (${order.customerPhone})`
      : `${isAr ? 'العميل:' : 'Customer:'} ${order.customerName}`
  );
  if (!isKitchenTicket) {
    lines.push(`${isAr ? 'الدفع:' : 'Payment:'} ${formatPaymentLabel(order, lang)}`);
  }
  if (order.fulfillmentType === 'delivery') {
    const addr = formatFullDeliveryAddress(order, lang);
    if (addr) lines.push(`${isAr ? 'العنوان:' : 'Address:'} ${addr}`);
  } else if (order.fulfillmentType === 'dine_in') {
    lines.push(`${isAr ? 'طاولة:' : 'Table:'} ${order.tableNumber || '01'}`);
  } else {
    lines.push(isAr ? 'استلام من المطعم' : 'Branch Pickup');
  }
  if (order.deliveryNotes) {
    lines.push(`${isAr ? 'ملاحظات:' : 'Notes:'} ${order.deliveryNotes}`);
  }
  lines.push('--------------------------------');
  if (isKitchenTicket) {
    const groups = groupOrderItemsByDepartment(order, categories, lang);
    for (const grp of groups) {
      lines.push(`[ ${isAr ? 'قسم:' : 'DEPT:'} ${grp.departmentName} ]`);
      for (const it of grp.items) {
        lines.push(`${it.quantity} x ${isAr ? it.name : it.nameEn}`);
      }
      lines.push('');
    }
  } else {
    for (const it of order.items) {
      lines.push(`${it.quantity} x ${isAr ? it.name : it.nameEn} = ${order.currency}${it.lineTotal.toFixed(2)}`);
    }
  }
  lines.push('--------------------------------');
  if (showPrices) {
    if (order.fulfillmentType === 'delivery') {
      lines.push(
        order.deliveryFee > 0
          ? `${isAr ? 'رسوم التوصيل:' : 'DELIVERY FEE:'} ${order.currency}${order.deliveryFee.toFixed(2)}`
          : `${isAr ? 'رسوم التوصيل:' : 'DELIVERY FEE:'} ${isAr ? 'توصيل مجاني' : 'Free Delivery'}`
      );
    }
    lines.push(`${isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:'} ${order.currency}${order.grandTotal.toFixed(2)}`);
  }
  if (showFooter && footerText) {
    lines.push(footerText);
  }
  if (isCancelled) {
    lines.push(isAr ? '*** هذا الطلب ملغى ***' : '*** ORDER CANCELLED ***');
    if (order.cancelledByName) {
      lines.push(
        isAr
          ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
          : `By ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`
      );
    }
  }
  return lines.join('\n');
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export function resolveThermalFontMultiplier(fontSize?: PrinterFontSize): number {
  if (fontSize === 'small') return 0.86;
  if (fontSize === 'large') return 1.16;
  return 1.0;
}

export function getThermalFontScaleCss(
  paperWidth: PrinterPaperWidth,
  fontSize?: PrinterFontSize
) {
  const m = resolveThermalFontMultiplier(fontSize);
  const p58 = paperWidth === '58mm';
  const px = (base: number) => `${(base * m).toFixed(1)}px`;
  return {
    body: px(p58 ? 10 : 11.5),
    title: px(p58 ? 13 : 15),
    sub: px(p58 ? 9.5 : 10),
    deptTitle: px(p58 ? 10.5 : 11),
    deptBand: px(p58 ? 11.5 : 13),
    cancelBanner: px(p58 ? 11 : 12.5),
    mono: px(p58 ? 10 : 10.5),
    orderNo: px(p58 ? 12.5 : 14),
    date: px(p58 ? 9.5 : 10),
    head: px(p58 ? 10 : 10.5),
    itemCashier: px(p58 ? 10.5 : 11.5),
    itemKitchen: px(p58 ? 12 : 13.5),
    itemNote: px(p58 ? 10 : 11),
    unit: px(p58 ? 9.5 : 10),
    note: px(p58 ? 10 : 10.5),
    grand: px(p58 ? 13 : 15),
    foot: px(p58 ? 10 : 10.5),
  };
}

/**
 * Renders the order receipt onto a crisp 1-bit monochrome canvas and encodes ESC/POS
 * GS v 0 raster bitmap bytes so Arabic RTL text, numbers & bars print cleanly on any
 * thermal POS printer without needing printer-specific Arabic codepage firmware.
 */
export function buildEscPosReceiptBytes(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'printerConfig'> &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  lang: Language,
  cfg: PrinterConfig,
  categories?: MenuCategory[]
): Uint8Array {
  const isAr = lang === 'ar';
  const isCancelled = order.status === 'cancelled';
  const isKitchenTicket = cfg.ticketMode === 'kitchen' || cfg.showItemPrices === false;
  const showRestPhone = !isKitchenTicket && cfg.showRestaurantPhone !== false;
  const showRestAddr = !isKitchenTicket && cfg.showRestaurantAddress !== false;
  const showCustPhone = !isKitchenTicket && cfg.showCustomerPhone !== false;
  const showBarcode = !isKitchenTicket && cfg.showOrderBarcode !== false;
  const showPrices = !isKitchenTicket && cfg.showItemPrices !== false;
  const showHeader = cfg.showHeaderNote !== false && Boolean(cfg.headerNote?.trim());
  const showFooter = !isKitchenTicket && cfg.showFooterNote !== false;
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';
  const footerText = cfg.footerNote?.trim()
    ? cfg.footerNote.trim()
    : isAr
    ? 'شكراً لزيارتكم — Menu Plus'
    : 'Thank you for your order';

  const paper58 = cfg.paperWidth === '58mm';
  const fontMult = resolveThermalFontMultiplier(cfg.fontSize);
  const pxWidth = paper58 ? 384 : 576; // 203 DPI standard thermal width (must be multiple of 8)
  const pad = paper58 ? 10 : 16;
  const baseScale = paper58 ? 0.72 : 1;
  const scale = baseScale * fontMult;
  const deptGroups = isKitchenTicket ? groupOrderItemsByDepartment(order, categories, lang) : [];
  const itemRowEst = fontMult > 1 ? 115 : 80;
  const wrapBuffer = fontMult > 1 ? 260 : 80;
  const estHeight = Math.round(
    (600 +
      wrapBuffer +
      order.items.length * itemRowEst +
      deptGroups.length * 52 +
      (taxNum ? 38 : 0) +
      (order.fulfillmentType === 'delivery' ? 140 : 20) +
      (showHeader ? 56 : 0) +
      (showFooter ? 60 : 0) +
      (isCancelled ? 180 : 0)) *
      scale
  );

  const canvas = document.createElement('canvas');
  canvas.width = pxWidth;
  canvas.height = Math.max(380, estHeight);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.direction = isAr ? 'rtl' : 'ltr';

  const startX = isAr ? pxWidth - pad : pad;
  const endX = isAr ? pad : pxWidth - pad;
  const f = (sz: number) => `${Math.max(11, Math.round(sz * scale))}px Cairo, Tahoma, sans-serif`;
  const fb = (sz: number) => `bold ${Math.max(11, Math.round(sz * scale))}px Cairo, Tahoma, sans-serif`;
  const fm = (sz: number) => `bold ${Math.max(10, Math.round(sz * scale))}px monospace`;

  let y = Math.round(30 * scale);
  if (isCancelled) {
    const boxH = Math.round(40 * scale);
    ctx.fillStyle = '#000000';
    ctx.fillRect(pad, y - Math.round(22 * scale), pxWidth - pad * 2, boxH);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = fb(20);
    ctx.fillText(isAr ? 'طلب ملغى — ORDER CANCELLED' : 'ORDER CANCELLED', pxWidth / 2, y + Math.round(5 * scale));
    ctx.fillStyle = '#000000';
    y += boxH + Math.round(14 * scale);
  }

  ctx.textAlign = 'center';
  ctx.font = fb(28);
  for (const ln of wrapTextLines(ctx, isAr ? restaurant.name : restaurant.nameEn, pxWidth - pad * 2)) {
    ctx.fillText(ln, pxWidth / 2, y);
    y += Math.round(30 * scale);
  }

  if (isKitchenTicket) {
    ctx.font = fb(17);
    ctx.fillText(
      cfg.printerName
        ? `${isAr ? 'تذكرة قسم:' : 'DEPT:'} ${cfg.printerName}`
        : isAr
        ? 'تذكرة تحضير الأقسام (سادة)'
        : 'DEPARTMENT KITCHEN TICKET',
      pxWidth / 2,
      y
    );
    y += Math.round(22 * scale);
  }

  if (taxNum) {
    ctx.font = fm(15);
    ctx.fillText(`${isAr ? 'الرقم الضريبي TRN:' : 'TRN:'} ${taxNum}`, pxWidth / 2, y);
    y += Math.round(22 * scale);
  }

  if (showHeader && cfg.headerNote) {
    ctx.font = f(17);
    for (const ln of wrapTextLines(ctx, cfg.headerNote.trim(), pxWidth - pad * 2)) {
      ctx.fillText(ln, pxWidth / 2, y);
      y += Math.round(22 * scale);
    }
  }

  const phone = restaurant.whatsappNumber || restaurant.phone;
  if (showRestPhone && phone) {
    ctx.font = fm(16);
    ctx.fillText(phone, pxWidth / 2, y);
    y += Math.round(22 * scale);
  }

  if (showRestAddr && restaurant.address) {
    ctx.font = f(15);
    for (const ln of wrapTextLines(ctx, restaurant.address, pxWidth - pad * 2)) {
      ctx.fillText(ln, pxWidth / 2, y);
      y += Math.round(22 * scale);
    }
  }

  ctx.font = fb(21);
  ctx.fillText(
    isAr
      ? `${isKitchenTicket ? 'تحضير طلب' : 'فاتورة طلب'} #${order.orderNumber}${isCancelled ? ' (ملغى)' : ''}`
      : `ORDER #${order.orderNumber}${isCancelled ? ' (CANCELLED)' : ''}`,
    pxWidth / 2,
    y
  );
  y += Math.round(22 * scale);

  const dt = new Date(order.createdAt);
  ctx.font = fm(14);
  ctx.fillText(`${dt.toLocaleDateString()} ${dt.toLocaleTimeString()}`, pxWidth / 2, y);
  y += Math.round(18 * scale);

  const divider = () => {
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(pxWidth - pad, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += Math.round(24 * scale);
  };

  divider();

  const pair = (label: string, value: string, bold = false) => {
    ctx.font = bold ? fb(18) : f(17);
    const labelWidth = ctx.measureText(label).width;
    const availValWidth = Math.max(60, pxWidth - pad * 2 - labelWidth - Math.round(12 * scale));
    const valLines = wrapTextLines(ctx, value, availValWidth);
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(label, startX, y);
    ctx.textAlign = isAr ? 'left' : 'right';
    for (const ln of valLines) {
      ctx.fillText(ln, endX, y);
      y += Math.round(25 * scale);
    }
  };

  const typeLabel =
    order.fulfillmentType === 'delivery'
      ? isAr ? 'توصيل للموقع' : 'DELIVERY'
      : order.fulfillmentType === 'pickup'
      ? isAr ? 'استلام من المطعم' : 'PICKUP'
      : isAr ? `طاولة (${order.tableNumber || '01'})` : `TABLE ${order.tableNumber || '01'}`;

  pair(isAr ? 'النوع:' : 'TYPE:', typeLabel, true);
  pair(isAr ? 'العميل:' : 'CUSTOMER:', order.customerName);
  if (showCustPhone) {
    pair(isAr ? 'الهاتف:' : 'PHONE:', order.customerPhone);
  }
  if (!isKitchenTicket) {
    pair(isAr ? 'الدفع:' : 'PAYMENT:', formatPaymentLabel(order, lang));
  }

  if (order.fulfillmentType === 'delivery') {
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.font = f(16);
    const fullAddr = formatFullDeliveryAddress(order, lang);
    const addr = `${isAr ? 'العنوان:' : 'Addr:'} ${fullAddr}`;
    for (const ln of wrapTextLines(ctx, addr, pxWidth - pad * 2)) {
      ctx.fillText(ln, startX, y);
      y += Math.round(22 * scale);
    }
    if (!isKitchenTicket && order.deliveryLat !== undefined && order.deliveryLng !== undefined) {
      ctx.font = fm(13);
      ctx.fillText(`GPS: ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}`, startX, y);
      y += Math.round(20 * scale);
    }
  }
  if (order.deliveryNotes) {
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.font = f(16);
    for (const ln of wrapTextLines(ctx, `${isAr ? 'ملاحظات:' : 'Notes:'} ${order.deliveryNotes}`, pxWidth - pad * 2)) {
      ctx.fillText(ln, startX, y);
      y += Math.round(22 * scale);
    }
  }

  divider();

  ctx.font = fb(16);
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'الصنف × الكمية' : 'ITEM x QTY', startX, y);
  if (showPrices) {
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(isAr ? 'الإجمالي' : 'TOTAL', endX, y);
  }
  y += Math.round(24 * scale);

  if (isKitchenTicket) {
    for (const grp of deptGroups) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(pad, y - Math.round(18 * scale), pxWidth - pad * 2, Math.round(26 * scale));
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fb(16);
      ctx.textAlign = 'center';
      ctx.fillText(`${isAr ? 'القسم:' : 'DEPT:'} ${grp.departmentName}`, pxWidth / 2, y);
      ctx.fillStyle = '#000000';
      y += Math.round(28 * scale);

      for (const line of grp.items) {
        ctx.font = fb(20);
        ctx.textAlign = isAr ? 'right' : 'left';
        for (const ln of wrapTextLines(ctx, `${line.quantity} × ${isAr ? line.name : line.nameEn}`, pxWidth - pad * 2)) {
          ctx.fillText(ln, startX, y);
          y += Math.round(28 * scale);
        }
        if (line.notes) {
          ctx.font = f(15);
          for (const ln of wrapTextLines(ctx, `• ${line.notes}`, pxWidth - pad * 2 - 12)) {
            ctx.fillText(ln, startX, y);
            y += Math.round(20 * scale);
          }
        }
      }
      y += Math.round(6 * scale);
    }
  } else {
    for (const line of order.items) {
      const priceText = showPrices ? `${order.currency}${line.lineTotal.toFixed(2)}` : '';
      ctx.font = fb(18);
      const priceWidth = showPrices ? ctx.measureText(priceText).width + Math.round(14 * scale) : 0;
      const maxNameWidth = Math.max(80, pxWidth - pad * 2 - priceWidth);
      const nameLines = wrapTextLines(
        ctx,
        `${line.quantity} × ${isAr ? line.name : line.nameEn}`,
        maxNameWidth
      );
      if (showPrices) {
        ctx.textAlign = isAr ? 'left' : 'right';
        ctx.fillText(priceText, endX, y);
      }
      ctx.textAlign = isAr ? 'right' : 'left';
      for (const ln of nameLines) {
        ctx.fillText(ln, startX, y);
        y += Math.round(24 * scale);
      }

      if (line.notes) {
        ctx.font = f(14);
        ctx.textAlign = isAr ? 'right' : 'left';
        for (const ln of wrapTextLines(ctx, `• ${line.notes}`, pxWidth - pad * 2 - 12)) {
          ctx.fillText(ln, startX, y);
          y += Math.round(20 * scale);
        }
      }

      if (showPrices) {
        ctx.font = f(14);
        ctx.textAlign = isAr ? 'right' : 'left';
        const unitInfo = `${order.currency}${line.finalUnitPrice.toFixed(2)}${
          line.discountPercent > 0 ? ` (-${line.discountPercent}%)` : ''
        }`;
        ctx.fillText(unitInfo, startX, y);
        y += Math.round(22 * scale);
      }
    }
  }

  divider();

  if (showPrices) {
    pair(isAr ? 'المجموع الفرعي:' : 'Subtotal:', `${order.currency}${order.subtotal.toFixed(2)}`);
    if (order.totalDiscount > 0) {
      pair(isAr ? 'الخصم:' : 'Discount:', `-${order.currency}${order.totalDiscount.toFixed(2)}`);
    }
    if (order.fulfillmentType === 'delivery') {
      pair(
        isAr ? 'رسوم التوصيل:' : 'Delivery Fee:',
        order.deliveryFee > 0
          ? `${order.currency}${order.deliveryFee.toFixed(2)}`
          : isAr
          ? 'توصيل مجاني'
          : 'Free Delivery'
      );
    }
    pair(isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:', `${order.currency}${order.grandTotal.toFixed(2)}`, true);
  }

  if (showBarcode) {
    y += Math.round(6 * scale);
    ctx.textAlign = 'center';
    ctx.font = fm(15);
    ctx.fillText('|||| || ||| |||| ||| ||||', pxWidth / 2, y);
    y += Math.round(18 * scale);
  }

  if (showFooter && footerText) {
    y += Math.round(6 * scale);
    ctx.textAlign = 'center';
    ctx.font = fb(16);
    for (const ln of wrapTextLines(ctx, footerText, pxWidth - pad * 2)) {
      ctx.fillText(ln, pxWidth / 2, y);
      y += Math.round(22 * scale);
    }
  }

  if (isCancelled) {
    y += Math.round(6 * scale);
    ctx.textAlign = 'center';
    ctx.font = fb(17);
    ctx.fillText(isAr ? '*** هذا الطلب ملغى ***' : '*** ORDER CANCELLED ***', pxWidth / 2, y);
    y += Math.round(22 * scale);
    if (order.cancelledByName) {
      ctx.font = f(15);
      ctx.fillText(
        isAr
          ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
          : `By ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`,
        pxWidth / 2,
        y
      );
      y += Math.round(22 * scale);
    }
  }

  const actualHeight = Math.min(canvas.height, y + 12);
  const imgData = ctx.getImageData(0, 0, pxWidth, actualHeight).data;
  const bytesPerRow = pxWidth / 8;
  const raster = new Uint8Array(bytesPerRow * actualHeight);

  for (let row = 0; row < actualHeight; row += 1) {
    for (let colByte = 0; colByte < bytesPerRow; colByte += 1) {
      let byteVal = 0;
      for (let bit = 0; bit < 8; bit += 1) {
        const x = colByte * 8 + bit;
        const idx = (row * pxWidth + x) * 4;
        const lum = 0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2];
        if (lum < 155) {
          byteVal |= 1 << (7 - bit);
        }
      }
      raster[row * bytesPerRow + colByte] = byteVal;
    }
  }

  const xL = bytesPerRow & 0xff;
  const xH = (bytesPerRow >> 8) & 0xff;
  const yL = actualHeight & 0xff;
  const yH = (actualHeight >> 8) & 0xff;

  const initCmd = [0x1b, 0x40]; // ESC @
  const rasterHeader = [0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH]; // GS v 0
  const feedCmd = [0x1b, 0x64, 0x04]; // Feed 4 lines
  const cutCmd = cfg.autoCut ? [0x1d, 0x56, 0x42, 0x00] : []; // GS V 66 0 (partial cut)

  const singleCopy = new Uint8Array(
    initCmd.length + rasterHeader.length + raster.length + feedCmd.length + cutCmd.length
  );
  let pos = 0;
  singleCopy.set(initCmd, pos);
  pos += initCmd.length;
  singleCopy.set(rasterHeader, pos);
  pos += rasterHeader.length;
  singleCopy.set(raster, pos);
  pos += raster.length;
  singleCopy.set(feedCmd, pos);
  pos += feedCmd.length;
  singleCopy.set(cutCmd, pos);

  const copies = Math.max(1, Math.min(5, cfg.copies || 1));
  if (copies === 1) return singleCopy;

  const multi = new Uint8Array(singleCopy.length * copies);
  for (let c = 0; c < copies; c += 1) {
    multi.set(singleCopy, c * singleCopy.length);
  }
  return multi;
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function pairUsbThermalPrinter(): Promise<{
  printerName: string;
  vendorId: number;
  productId: number;
}> {
  const usb = (navigator as unknown as { usb?: NavigatorUsbLike }).usb;
  if (!usb) {
    throw new Error('متصفحك لا يدعم ربط USB المباشر. استخدم Chrome أو Edge، أو اختر "من المتصفح".');
  }
  const device = await usb.requestDevice({ filters: [] });
  return {
    printerName: device.productName || `USB POS Printer (${device.vendorId.toString(16)})`,
    vendorId: device.vendorId,
    productId: device.productId,
  };
}

export async function pairSerialThermalPrinter(): Promise<{
  printerName: string;
}> {
  const serial = (navigator as unknown as { serial?: NavigatorSerialLike }).serial;
  if (!serial) {
    throw new Error('متصفحك لا يدعم ربط Serial/Bluetooth المباشر. استخدم Chrome أو Edge، أو اختر "من المتصفح".');
  }
  const port = await serial.requestPort();
  cachedSerialPort = port;
  return {
    printerName: 'طابعة تسلسلية / بلوتوث POS',
  };
}

export async function sendBytesOverWebUsb(bytes: Uint8Array, cfg: Partial<PrinterConfig>): Promise<void> {
  const usb = (navigator as unknown as { usb?: NavigatorUsbLike }).usb;
  if (!usb) {
    throw new Error('WebUSB is unavailable in this browser.');
  }
  const devices = await usb.getDevices();
  let target = devices.find(
    (d) =>
      (!cfg.usbVendorId || d.vendorId === cfg.usbVendorId) &&
      (!cfg.usbProductId || d.productId === cfg.usbProductId)
  );
  if (!target) {
    target = await usb.requestDevice({ filters: [] });
  }

  if (!target.opened) {
    await target.open();
  }
  if (!target.configuration) {
    await target.selectConfiguration(1);
  }

  const iface =
    target.configuration?.interfaces.find((i) =>
      i.alternates.some((a) => a.endpoints.some((e) => e.direction === 'out'))
    ) || target.configuration?.interfaces[0];

  if (!iface) {
    throw new Error('لم يتم العثور على منفذ الطباعة في جهاز USB.');
  }

  await target.claimInterface(iface.interfaceNumber);
  try {
    const alt =
      iface.alternates.find((a) => a.endpoints.some((e) => e.direction === 'out')) ||
      iface.alternates[0];
    const outEp = alt?.endpoints.find((e) => e.direction === 'out');
    if (!outEp) {
      throw new Error('لم يتم العثور على قناة الإرسال للطابعة.');
    }

    const chunkSize = 4096;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.slice(i, i + chunkSize);
      await target.transferOut(outEp.endpointNumber, chunk);
    }
  } finally {
    await target.releaseInterface(iface.interfaceNumber).catch(() => undefined);
    await target.close().catch(() => undefined);
  }
}

export async function sendBytesOverSerial(bytes: Uint8Array, cfg: Partial<PrinterConfig>): Promise<void> {
  const serial = (navigator as unknown as { serial?: NavigatorSerialLike }).serial;
  if (!serial) {
    throw new Error('Web Serial is unavailable in this browser.');
  }
  let port = cachedSerialPort;
  if (!port) {
    const ports = await serial.getPorts();
    port = ports[0] || (await serial.requestPort());
    cachedSerialPort = port;
  }

  if (!port.writable) {
    await port.open({ baudRate: cfg.serialBaudRate || 9600 });
  }
  const writer = port.writable?.getWriter();
  if (!writer) {
    throw new Error('تعذر فتح قناة الإرسال التسلسلية للطابعة.');
  }
  try {
    const chunkSize = 1024;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      await writer.write(bytes.slice(i, i + chunkSize));
    }
  } finally {
    writer.releaseLock();
  }
}

export async function sendEscPosBase64ToWebUsb(
  escposBase64: string,
  cfg: Partial<PrinterConfig> = {}
): Promise<void> {
  const bytes = base64ToUint8Array(escposBase64);
  await sendBytesOverWebUsb(bytes, cfg);
}

export async function sendEscPosBase64ToSerial(
  escposBase64: string,
  cfg: Partial<PrinterConfig> = {}
): Promise<void> {
  const bytes = base64ToUint8Array(escposBase64);
  await sendBytesOverSerial(bytes, cfg);
}

export function printReceiptTextViaSystemFrame(
  receiptText: string,
  title: string,
  paperWidth: PrinterPaperWidth = '80mm',
  copies = 1,
  fontSize?: PrinterFontSize
): Promise<void> {
  const safeCopies = Math.max(1, Math.min(5, copies || 1));
  const fs = getThermalFontScaleCss(paperWidth, fontSize);
  const sheetHtml = `
    <div class="sheet">
      <div class="head">${escapeHtml(title)}</div>
      <pre class="body">${escapeHtml(receiptText)}</pre>
    </div>
  `;
  const sheets = Array.from({ length: safeCopies }, () => sheetHtml).join('<div class="cut"></div>');
  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${paperWidth} auto; margin: 2mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Cairo, Tahoma, monospace; font-size: ${fs.body}; }
  .sheet { width: ${paperWidth === '58mm' ? '52mm' : '74mm'}; margin: 0 auto; padding: 4px 2px; }
  .head { font-weight: 800; font-size: ${fs.deptBand}; text-align: center; border-bottom: 1px dashed #222; padding-bottom: 5px; margin-bottom: 6px; }
  .body { white-space: pre-wrap; word-break: break-word; font-family: inherit; margin: 0; line-height: 1.5; }
  .cut { page-break-after: always; }
</style>
</head>
<body>${sheets}</body>
</html>`;

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    let fired = false;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2500);
    };
    const triggerPrint = () => {
      if (fired) return;
      fired = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        cleanup();
        resolve();
      }
    };
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      iframe.onload = () => setTimeout(triggerPrint, 80);
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(triggerPrint, 250);
    } else {
      window.print();
      cleanup();
      resolve();
    }
  });
}

/**
 * Isolated hidden-iframe thermal roll paper print (works cleanly inside embedded iframes,
 * supports 80mm and 58mm roll printers installed on Windows/Mac/Android/iPad, zero UI bleed).
 */
export function printViaSystemThermalFrame(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'> &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  lang: Language,
  cfg?: PrinterConfig,
  categories?: MenuCategory[]
): Promise<void> {
  const isAr = lang === 'ar';
  const isCancelled = order.status === 'cancelled';
  const isKitchenTicket = cfg?.ticketMode === 'kitchen' || cfg?.showItemPrices === false;
  const paper = cfg?.paperWidth === '58mm' ? '58mm' : '80mm';
  const fontSize: PrinterFontSize = cfg?.fontSize || restaurant.printerConfig?.fontSize || 'medium';
  const fs = getThermalFontScaleCss(paper, fontSize);
  const copies = Math.max(1, Math.min(5, cfg?.copies || 1));
  const created = new Date(order.createdAt);
  const showRestPhone = !isKitchenTicket && cfg?.showRestaurantPhone !== false;
  const showRestAddr = !isKitchenTicket && cfg?.showRestaurantAddress !== false;
  const showCustPhone = !isKitchenTicket && cfg?.showCustomerPhone !== false;
  const showBarcode = !isKitchenTicket && cfg?.showOrderBarcode !== false;
  const showPrices = !isKitchenTicket && cfg?.showItemPrices !== false;
  const rawLogo = (restaurant.logoUrl || '').trim();
  const safeLogoUrl =
    rawLogo.startsWith('https://') ||
    rawLogo.startsWith('http://') ||
    rawLogo.startsWith('/') ||
    rawLogo.startsWith('data:image/')
      ? rawLogo
      : '';
  const showLogo = !isKitchenTicket && Boolean(safeLogoUrl) && cfg?.showRestaurantLogo !== false;
  const showHeader = cfg?.showHeaderNote !== false && Boolean(cfg?.headerNote?.trim());
  const showFooter = !isKitchenTicket && cfg?.showFooterNote !== false;
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';
  const footerText = cfg?.footerNote?.trim()
    ? cfg.footerNote.trim()
    : isAr
    ? 'شكراً لزيارتكم — Menu Plus'
    : 'Thank you — Menu Plus';

  const typeLabel =
    order.fulfillmentType === 'delivery'
      ? isAr ? 'توصيل للموقع' : 'DELIVERY'
      : order.fulfillmentType === 'pickup'
      ? isAr ? 'استلام من المطعم' : 'PICKUP'
      : isAr ? `طاولة (${order.tableNumber || '01'})` : `TABLE ${order.tableNumber || '01'}`;

  const deptGroups = isKitchenTicket ? groupOrderItemsByDepartment(order, categories, lang) : [];
  const fullAddr = formatFullDeliveryAddress(order, lang);

  const singleSheetHtml = `
    <div class="sheet">
      ${
        isCancelled
          ? `<div class="cancel-banner">${escapeHtml(isAr ? '*** طلب ملغى · ORDER CANCELLED ***' : '*** ORDER CANCELLED ***')}${
              order.cancelledByName
                ? `<div style="font-size:10px;font-weight:700;margin-top:2px;">${escapeHtml(
                    isAr
                      ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
                      : `By ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`
                  )}</div>`
                : ''
            }</div>`
          : ''
      }
      <div class="center pb">
        ${showLogo ? `<img class="logo" src="${escapeHtml(safeLogoUrl)}" alt="" />` : ''}
        <div class="title">${escapeHtml(isAr ? restaurant.name : restaurant.nameEn)}</div>
        ${
          isKitchenTicket
            ? `<div class="dept-title">${escapeHtml(
                cfg?.printerName
                  ? `${isAr ? 'تذكرة قسم:' : 'DEPT:'} ${cfg.printerName}`
                  : isAr
                  ? 'تذكرة تحضير الأقسام (سادة)'
                  : 'DEPARTMENT KITCHEN TICKET'
              )}</div>`
            : ''
        }
        ${taxNum ? `<div class="mono">${escapeHtml(isAr ? 'الرقم الضريبي TRN:' : 'TRN:')} ${escapeHtml(taxNum)}</div>` : ''}
        ${showHeader && cfg?.headerNote ? `<div class="sub">${escapeHtml(cfg.headerNote.trim())}</div>` : ''}
        ${showRestPhone && (restaurant.whatsappNumber || restaurant.phone) ? `<div class="mono">${escapeHtml(restaurant.whatsappNumber || restaurant.phone)}</div>` : ''}
        ${showRestAddr && restaurant.address ? `<div class="sub">${escapeHtml(restaurant.address)}</div>` : ''}
        <div class="order-no">${escapeHtml(isAr ? `طلب رقم #${order.orderNumber}${isCancelled ? ' (ملغى)' : ''}` : `ORDER #${order.orderNumber}${isCancelled ? ' (CANCELLED)' : ''}`)}</div>
        <div class="date">${escapeHtml(created.toLocaleDateString())} · ${escapeHtml(created.toLocaleTimeString())}</div>
      </div>

      <div class="section">
        <div class="row bold"><span>${isAr ? 'نوع الطلب:' : 'TYPE:'}</span><span>${escapeHtml(typeLabel)}</span></div>
        <div class="row"><span>${isAr ? 'العميل:' : 'CUSTOMER:'}</span><span>${escapeHtml(order.customerName)}</span></div>
        ${showCustPhone ? `<div class="row"><span>${isAr ? 'الهاتف:' : 'PHONE:'}</span><span dir="ltr">${escapeHtml(order.customerPhone)}</span></div>` : ''}
        ${!isKitchenTicket ? `<div class="row"><span>${isAr ? 'طريقة الدفع:' : 'PAYMENT:'}</span><span>${escapeHtml(formatPaymentLabel(order, lang))}</span></div>` : ''}
        ${
          order.fulfillmentType === 'delivery'
            ? `<div class="note"><strong>${isAr ? 'التوصيل:' : 'Delivery:'}</strong> ${escapeHtml(fullAddr)}${
                !isKitchenTicket && order.deliveryLat !== undefined && order.deliveryLng !== undefined
                  ? `<br/><span class="mono">GPS: ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}</span>`
                  : ''
              }</div>`
            : ''
        }
        ${order.deliveryNotes ? `<div class="note">${isAr ? 'ملاحظات:' : 'Notes:'} ${escapeHtml(order.deliveryNotes)}</div>` : ''}
      </div>

      <div class="section">
        <div class="row head"><span>${isAr ? 'الصنف × الكمية' : 'ITEM x QTY'}</span>${showPrices ? `<span>${isAr ? 'المجموع' : 'TOTAL'}</span>` : ''}</div>
        ${
          isKitchenTicket
            ? deptGroups
                .map(
                  (grp) => `
          <div class="dept-band">${escapeHtml(isAr ? 'القسم:' : 'DEPT:')} ${escapeHtml(grp.departmentName)}</div>
          ${grp.items
            .map(
              (it) => `
          <div class="item">
            <div class="row bold" style="font-size:${fs.itemKitchen};">
              <span>${it.quantity} × ${escapeHtml(isAr ? it.name : it.nameEn)}</span>
            </div>
            ${it.notes ? `<div class="note" style="font-weight:700;padding-inline-start:8px;">• ${escapeHtml(it.notes)}</div>` : ''}
          </div>`
            )
            .join('')}`
                )
                .join('')
            : order.items
                .map(
                  (it) => `
          <div class="item">
            <div class="row bold">
              <span>${it.quantity} × ${escapeHtml(isAr ? it.name : it.nameEn)}</span>
              ${showPrices ? `<span>${escapeHtml(order.currency)}${it.lineTotal.toFixed(2)}</span>` : ''}
            </div>
            ${it.notes ? `<div class="note" style="padding-inline-start:8px;">• ${escapeHtml(it.notes)}</div>` : ''}
            ${
              showPrices
                ? `<div class="unit">${escapeHtml(order.currency)}${it.finalUnitPrice.toFixed(2)}${
                    it.discountPercent > 0 ? ` (-${it.discountPercent}%)` : ''
                  }</div>`
                : ''
            }
          </div>`
                )
                .join('')
        }
      </div>

      ${
        showPrices
          ? `<div class="section">
        <div class="row"><span>${isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span><span>${escapeHtml(order.currency)}${order.subtotal.toFixed(2)}</span></div>
        ${
          order.totalDiscount > 0
            ? `<div class="row"><span>${isAr ? 'الخصم:' : 'Discount:'}</span><span>-${escapeHtml(order.currency)}${order.totalDiscount.toFixed(2)}</span></div>`
            : ''
        }
        ${
          order.fulfillmentType === 'delivery'
            ? `<div class="row"><span>${isAr ? 'رسوم التوصيل:' : 'Delivery Fee:'}</span><span>${
                order.deliveryFee > 0
                  ? `${escapeHtml(order.currency)}${order.deliveryFee.toFixed(2)}`
                  : isAr
                  ? 'توصيل مجاني'
                  : 'Free Delivery'
              }</span></div>`
            : ''
        }
        <div class="row grand"><span>${isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:'}</span><span>${escapeHtml(order.currency)}${order.grandTotal.toFixed(2)}</span></div>
      </div>`
          : ''
      }

      <div class="center foot">
        ${showBarcode ? `<div class="bars">|||| || ||| |||| ||| ||||</div><div>${escapeHtml(order.orderNumber)}</div>` : ''}
        ${showFooter && footerText ? `<div class="thanks">${escapeHtml(footerText)}</div>` : ''}
        ${
          isCancelled
            ? `<div class="cancel-banner">${escapeHtml(isAr ? '*** هذا الطلب ملغى ***' : '*** ORDER CANCELLED ***')}${
                order.cancelledByName
                  ? `<div style="font-size:10px;font-weight:700;margin-top:2px;">${escapeHtml(
                      isAr
                        ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
                        : `By ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`
                    )}</div>`
                  : ''
              }</div>`
            : ''
        }
      </div>
    </div>
  `;

  const sheets = Array.from({ length: copies }, () => singleSheetHtml).join('<div class="cut"></div>');

  const html = `<!DOCTYPE html>
<html lang="${isAr ? 'ar' : 'en'}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${paper} auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Cairo, Tahoma, Arial, sans-serif; font-size: ${fs.body}; line-height: 1.45; }
  .sheet { width: 100%; max-width: ${paper === '58mm' ? '48mm' : '68mm'}; margin: 0 auto; padding: 3mm 4mm; overflow: hidden; }
  .center { text-align: center; }
  .pb { padding-bottom: 8px; border-bottom: 1.5px dashed #000; }
  .cancel-banner { background: #fff; color: #000; font-weight: 900; font-size: ${fs.cancelBanner}; text-align: center; padding: 5px 4px; margin: 4px 0 6px; border: 2px solid #000; letter-spacing: 0.5px; }
  .dept-title { font-size: ${fs.deptTitle}; font-weight: 900; color: #000; background: #fff; border: 1.5px solid #000; padding: 2px 8px; margin: 4px auto; display: inline-block; }
  .dept-band { background: #fff; color: #000; border: 2px solid #000; font-weight: 900; font-size: ${fs.deptBand}; text-align: center; padding: 4px 6px; margin: 6px 0 5px; }
  .logo { width: ${paper === '58mm' ? '38px' : '46px'}; height: ${paper === '58mm' ? '38px' : '46px'}; border-radius: 50%; object-fit: cover; margin: 0 auto 5px; display: block; background: #fff; padding: 2px; border: 1.5px solid #000; filter: grayscale(100%) brightness(1.35) contrast(1.25); }
  .title { font-size: ${fs.title}; font-weight: 900; color: #000; }
  .sub { font-size: ${fs.sub}; color: #000; }
  .mono { font-family: monospace; font-size: ${fs.mono}; color: #000; font-weight: 700; }
  .order-no { font-weight: 900; font-size: ${fs.orderNo}; margin-top: 4px; font-family: monospace; color: #000; }
  .date { font-size: ${fs.date}; color: #000; font-family: monospace; }
  .section { padding: 7px 0; border-bottom: 1.5px dashed #000; }
  .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; word-break: break-word; color: #000; }
  .row > span:first-child { min-width: 0; }
  .row > span:last-child { flex-shrink: 0; }
  .row.bold { font-weight: 800; }
  .row.head { font-size: ${fs.head}; font-weight: 900; border-bottom: 1.5px solid #000; padding-bottom: 3px; margin-bottom: 4px; }
  .item { margin-bottom: 6px; }
  .unit { font-size: ${fs.unit}; color: #000; }
  .note { margin-top: 4px; font-size: ${fs.note}; color: #000; word-break: break-word; }
  .row.grand { font-size: ${fs.grand}; font-weight: 900; border-top: 1.5px solid #000; margin-top: 4px; padding-top: 4px; }
  .foot { padding-top: 8px; font-size: ${fs.foot}; color: #000; }
  .bars { letter-spacing: 2px; font-weight: 900; font-family: monospace; color: #000; }
  .thanks { margin-top: 4px; font-weight: 800; color: #000; }
  .cut { page-break-after: always; break-after: page; }
</style>
</head>
<body>${sheets}</body>
</html>`;

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    let fired = false;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2500);
    };

    const triggerPrint = () => {
      if (fired) return;
      fired = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        cleanup();
        resolve();
      }
    };

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      iframe.onload = () => setTimeout(triggerPrint, 80);
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(triggerPrint, 250);
    } else {
      window.print();
      cleanup();
      resolve();
    }
  });
}

/**
 * Prints ALL matched department tickets in ONE isolated thermal roll document with automatic
 * page-break cuts between each department slip (and copy) so browser thermal printing never
 * drops subsequent tickets.
 */
export function printDepartmentTicketsViaSystemFrame(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'
  > &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  tickets: DepartmentTicket[],
  lang: Language,
  fallbackPaperWidth?: PrinterPaperWidth,
  fallbackFontSize?: PrinterFontSize
): Promise<void> {
  if (tickets.length === 0) return Promise.resolve();
  const isAr = lang === 'ar';
  const paper: PrinterPaperWidth =
    tickets[0]?.department.paperWidth ||
    fallbackPaperWidth ||
    restaurant.printerConfig?.paperWidth ||
    '80mm';
  const fontSize: PrinterFontSize =
    fallbackFontSize || restaurant.printerConfig?.fontSize || 'medium';
  const fs = getThermalFontScaleCss(paper, fontSize);
  const created = new Date(order.createdAt);
  const typeLabel =
    order.fulfillmentType === 'delivery'
      ? isAr ? 'توصيل للموقع' : 'DELIVERY'
      : order.fulfillmentType === 'pickup'
      ? isAr ? 'استلام من المطعم' : 'PICKUP'
      : isAr ? `طاولة (${order.tableNumber || '01'})` : `TABLE ${order.tableNumber || '01'}`;
  const fullAddr = formatFullDeliveryAddress(order, lang);
  const isCancelled = order.status === 'cancelled';
  const taxNum = (restaurant.taxNumber || '').trim();
  const rawLogo = (restaurant.logoUrl || '').trim();
  const safeLogoUrl =
    rawLogo.startsWith('https://') ||
    rawLogo.startsWith('http://') ||
    rawLogo.startsWith('/') ||
    rawLogo.startsWith('data:image/')
      ? rawLogo
      : '';

  const allSheets: string[] = [];
  for (const tk of tickets) {
    const dept = tk.department;
    const copies = Math.max(1, Math.min(5, dept.copies || 1));
    const isCashier = Boolean(dept.isCashier);
    const showPrices = isCashier;
    const showLogo = isCashier && Boolean(safeLogoUrl) && restaurant.printerConfig?.showRestaurantLogo !== false;
    const deptTitle = isAr
      ? dept.name || dept.nameEn
      : dept.nameEn || dept.name;

    const sheetHtml = `
      <div class="sheet">
        ${
          isCancelled
            ? `<div class="cancel-banner">${escapeHtml(isAr ? '*** طلب ملغى · ORDER CANCELLED ***' : '*** ORDER CANCELLED ***')}</div>`
            : ''
        }
        <div class="center pb">
          ${showLogo ? `<img class="logo" src="${escapeHtml(safeLogoUrl)}" alt="" />` : ''}
          <div class="title">${escapeHtml(isAr ? restaurant.name : restaurant.nameEn)}</div>
          <div class="dept-band">${escapeHtml(
            isCashier
              ? isAr ? 'فاتورة الكاشير (الطلب الكامل)' : 'CASHIER RECEIPT (FULL ORDER)'
              : isAr ? `قسم: ${deptTitle}` : `DEPT: ${deptTitle}`
          )}</div>
          ${showPrices && taxNum ? `<div class="mono">TRN: ${escapeHtml(taxNum)}</div>` : ''}
          <div class="order-no">${escapeHtml(isAr ? `طلب رقم #${order.orderNumber}${isCancelled ? ' (ملغى)' : ''}` : `ORDER #${order.orderNumber}`)}</div>
          <div class="date">${escapeHtml(created.toLocaleDateString())} · ${escapeHtml(created.toLocaleTimeString())}</div>
        </div>

        <div class="section">
          <div class="row bold"><span>${isAr ? 'النوع:' : 'TYPE:'}</span><span>${escapeHtml(typeLabel)}</span></div>
          <div class="row"><span>${isAr ? 'العميل:' : 'CUSTOMER:'}</span><span>${escapeHtml(order.customerName)}</span></div>
          ${showPrices && order.customerPhone ? `<div class="row"><span>${isAr ? 'الهاتف:' : 'PHONE:'}</span><span dir="ltr">${escapeHtml(order.customerPhone)}</span></div>` : ''}
          ${showPrices ? `<div class="row"><span>${isAr ? 'الدفع:' : 'PAYMENT:'}</span><span>${escapeHtml(formatPaymentLabel(order, lang))}</span></div>` : ''}
          ${showPrices && order.fulfillmentType === 'delivery' && fullAddr ? `<div class="note"><strong>${isAr ? 'العنوان:' : 'Addr:'}</strong> ${escapeHtml(fullAddr)}</div>` : ''}
          ${order.deliveryNotes ? `<div class="note"><strong>${isAr ? 'ملاحظات الطلب:' : 'Order Note:'}</strong> ${escapeHtml(order.deliveryNotes)}</div>` : ''}
        </div>

        <div class="section">
          <div class="row head"><span>${isAr ? 'الصنف × الكمية' : 'ITEM x QTY'}</span>${showPrices ? `<span>${isAr ? 'السعر' : 'TOTAL'}</span>` : ''}</div>
          ${tk.items
            .map(
              (it) => `
            <div class="item">
              <div class="row bold" style="font-size:${showPrices ? fs.itemCashier : fs.itemKitchen};">
                <span class="qty-item"><span class="qty-badge">${it.quantity}</span> × ${escapeHtml(isAr ? it.name : it.nameEn)}</span>
                ${showPrices ? `<span class="price-val">${escapeHtml(order.currency)}${it.lineTotal.toFixed(2)}</span>` : ''}
              </div>
              ${it.notes ? `<div class="item-note">• ${escapeHtml(it.notes)}</div>` : ''}
            </div>`
            )
            .join('')}
        </div>

        ${
          showPrices
            ? `<div class="section">
          <div class="row"><span>${isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span><span>${escapeHtml(order.currency)}${(tk.scopedOrder.subtotal ?? order.subtotal).toFixed(2)}</span></div>
          ${(tk.scopedOrder.totalDiscount ?? 0) > 0 ? `<div class="row"><span>${isAr ? 'الخصم:' : 'Discount:'}</span><span>-${escapeHtml(order.currency)}${tk.scopedOrder.totalDiscount.toFixed(2)}</span></div>` : ''}
          ${isCashier && order.fulfillmentType === 'delivery' ? `<div class="row"><span>${isAr ? 'التوصيل:' : 'Delivery:'}</span><span>${order.deliveryFee > 0 ? `${escapeHtml(order.currency)}${order.deliveryFee.toFixed(2)}` : isAr ? 'مجاني' : 'Free'}</span></div>` : ''}
          <div class="row grand"><span>${isAr ? 'الإجمالي:' : 'TOTAL:'}</span><span>${escapeHtml(order.currency)}${(tk.scopedOrder.grandTotal ?? order.grandTotal).toFixed(2)}</span></div>
        </div>`
            : `<div class="center foot" style="font-weight:900;">${escapeHtml(isAr ? `عدد الأصناف: ${tk.items.reduce((s, i) => s + i.quantity, 0)}` : `Items: ${tk.items.reduce((s, i) => s + i.quantity, 0)}`)}</div>`
        }
        ${
          showPrices && restaurant.printerConfig?.showFooterNote !== false
            ? `<div class="center foot"><div class="bars">|||| || ||| |||| |||</div><div>${escapeHtml(restaurant.printerConfig?.footerNote?.trim() || (isAr ? 'شكراً لزيارتكم — Menu Plus' : 'Thank you — Menu Plus'))}</div></div>`
            : ''
        }
      </div>
    `;

    for (let c = 0; c < copies; c += 1) {
      allSheets.push(sheetHtml);
    }
  }

  const html = `<!DOCTYPE html>
<html lang="${isAr ? 'ar' : 'en'}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${paper} auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Cairo, Tahoma, Arial, sans-serif; font-size: ${fs.body}; line-height: 1.45; }
  .sheet { width: 100%; max-width: ${paper === '58mm' ? '48mm' : '68mm'}; margin: 0 auto; padding: 3mm 4mm; overflow: hidden; }
  .center { text-align: center; }
  .pb { padding-bottom: 8px; border-bottom: 1.5px dashed #000; }
  .cancel-banner { background: #fff; color: #000; border: 2px solid #000; font-weight: 900; font-size: ${fs.cancelBanner}; text-align: center; padding: 4px; margin-bottom: 5px; }
  .dept-band { background: #fff; color: #000; border: 2px solid #000; font-weight: 900; font-size: ${fs.deptBand}; text-align: center; padding: 4px 6px; margin: 5px 0; }
  .logo { width: ${paper === '58mm' ? '38px' : '46px'}; height: ${paper === '58mm' ? '38px' : '46px'}; border-radius: 50%; object-fit: cover; margin: 0 auto 4px; display: block; background: #fff; padding: 2px; border: 1.5px solid #000; filter: grayscale(100%) brightness(1.35) contrast(1.25); }
  .title { font-size: ${fs.title}; font-weight: 900; color: #000; }
  .mono { font-family: monospace; font-size: ${fs.mono}; color: #000; font-weight: 700; }
  .order-no { font-weight: 900; font-size: ${fs.orderNo}; margin-top: 3px; font-family: monospace; color: #000; }
  .date { font-size: ${fs.date}; color: #000; font-family: monospace; }
  .section { padding: 7px 0; border-bottom: 1.5px dashed #000; }
  .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; word-break: break-word; color: #000; }
  .row > span:first-child { min-width: 0; }
  .row > span:last-child { flex-shrink: 0; }
  .qty-item { flex: 1; min-width: 0; word-break: break-word; }
  .qty-badge { display: inline-block; min-width: 18px; text-align: center; border: 1.5px solid #000; padding: 0 3px; font-weight: 900; font-family: monospace; }
  .price-val { flex-shrink: 0; font-family: monospace; font-weight: 800; }
  .row.bold { font-weight: 800; }
  .row.head { font-size: ${fs.head}; font-weight: 900; border-bottom: 1.5px solid #000; padding-bottom: 3px; margin-bottom: 5px; }
  .item { margin-bottom: 6px; }
  .item-note { font-size: ${fs.itemNote}; font-weight: 800; color: #000; padding-inline-start: 10px; margin-top: 2px; }
  .note { margin-top: 4px; font-size: ${fs.note}; color: #000; word-break: break-word; }
  .row.grand { font-size: ${fs.grand}; font-weight: 900; border-top: 1.5px solid #000; margin-top: 4px; padding-top: 4px; }
  .foot { padding-top: 8px; font-size: ${fs.foot}; color: #000; }
  .bars { letter-spacing: 2px; font-weight: 900; font-family: monospace; color: #000; }
  .cut { page-break-after: always; break-after: page; }
</style>
</head>
<body>${allSheets.join('<div class="cut"></div>')}</body>
</html>`;

  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    let fired = false;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2500);
    };

    const triggerPrint = () => {
      if (fired) return;
      fired = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        cleanup();
        resolve();
      }
    };

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      iframe.onload = () => setTimeout(triggerPrint, 80);
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(triggerPrint, 280);
    } else {
      window.print();
      cleanup();
      resolve();
    }
  });
}

export function filterOrderForPrinter(
  order: CustomerOrder,
  cfg: PrinterConfig,
  menuItems?: MenuItem[],
  categories?: MenuCategory[]
): CustomerOrder | null {
  if (
    Array.isArray(cfg.orderTypes) &&
    cfg.orderTypes.length > 0 &&
    !cfg.orderTypes.includes(order.fulfillmentType)
  ) {
    return null;
  }

  if (cfg.isPrimary || !Array.isArray(cfg.categoryIds) || cfg.categoryIds.length === 0) {
    return order;
  }
  const allowedCats = new Set(cfg.categoryIds);
  const itemCatMap = new Map<string, string>();
  if (menuItems) {
    for (const m of menuItems) {
      itemCatMap.set(m.id, m.categoryId);
    }
  }
  const catDeptMap = new Map<string, string>();
  if (categories) {
    for (const c of categories) {
      if (c.kitchenDepartmentId) catDeptMap.set(c.id, c.kitchenDepartmentId);
    }
  }
  const filteredItems = order.items.filter((line) => {
    const catId = line.categoryId || itemCatMap.get(line.itemId);
    return catId ? allowedCats.has(catId) : false;
  });
  if (filteredItems.length === 0) {
    return null;
  }
  return buildScopedOrderForItems(order, filteredItems);
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export async function checkLocalBridgeStatus(bridgeUrl = 'http://127.0.0.1:9191'): Promise<{
  online: boolean;
  platform?: string;
  version?: string;
}> {
  const cleanBase = bridgeUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2200);
  try {
    const res = await fetch(`${cleanBase}/status`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return { online: false };
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      platform?: string;
      version?: string;
    };
    return {
      online: Boolean(data.ok ?? true),
      platform: data.platform || 'Local Bridge',
      version: data.version || '2.0',
    };
  } catch {
    return { online: false };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function testLocalBridgeTcp(
  bridgeUrl: string,
  ipAddress: string,
  port = 9100
): Promise<{ ok: boolean; latencyMs?: number; reason?: string; error?: string }> {
  const baseUrl = (bridgeUrl || 'http://127.0.0.1:9191').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${baseUrl}/test-tcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ipAddress, port: Number(port) || 9100 }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      latencyMs?: number;
      reason?: string;
      error?: string;
    };
    if (res.ok && data.ok) {
      return { ok: true, latencyMs: data.latencyMs };
    }
    return {
      ok: false,
      reason: data.reason || (data.error?.includes('Refused') ? 'Connection Refused' : 'Timeout'),
      error: data.error || 'TCP connection failed',
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'Bridge Offline',
      error: err instanceof Error ? err.message : 'Local bridge unreachable',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function sendBytesToLocalBridge(bytes: Uint8Array, cfg: PrinterConfig): Promise<void> {
  const baseUrl = (cfg.bridgeUrl || 'http://127.0.0.1:9191').replace(/\/+$/, '');
  const escposBase64 = uint8ArrayToBase64(bytes);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`${baseUrl}/print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ipAddress: cfg.ipAddress || '',
        port: cfg.port || 9100,
        printerName: cfg.printerName || '',
        escposBase64,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'تعذر الإرسال إلى برنامج الطباعة المحلي.');
    }
  } finally {
    window.clearTimeout(timer);
  }
}

function triggerFileDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}

function sanitizeShellLiteral(val: string | undefined): string {
  return String(val || '').replace(/[\r\n"'`$\\]/g, '').trim();
}

export function downloadWindowsPrintBridgeBat(opts: PrintBridgeDownloadOptions = {}): void {
  const serverUrl = sanitizeShellLiteral(
    opts.serverUrl || (typeof window !== 'undefined' ? window.location.origin : '')
  );
  const pairingToken = sanitizeShellLiteral(opts.pairingToken);
  const restaurantId = sanitizeShellLiteral(opts.restaurantId);
  const printerName = sanitizeShellLiteral(opts.printerName);
  const ipAddress = sanitizeShellLiteral(opts.ipAddress);
  const port = Math.max(1, Math.min(65535, Number(opts.port) || 9100));

  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    'title Menu Plus Print Bridge v2.2 (Cloud + LAN + USB Spooler)',
    'color 0E',
    'setlocal enabledelayedexpansion',
    'set "MP_SELF=%~f0"',
    'set "MP_INBOX=%USERPROFILE%\\Downloads\\MenuPlus-POS-Inbox"',
    'if not exist "%MP_INBOX%" mkdir "%MP_INBOX%"',
    'echo ========================================================================',
    'echo   Menu Plus - Full Thermal POS Print Bridge v2.2 (Windows Multi-Tenant)',
    'echo   1. Cloud Auto-Poll Engine (Prints even when browser is closed)',
    'echo   2. Local Silent HTTP Server (http://127.0.0.1:9191 + /test-tcp)',
    'echo   3. Supports LAN IP:Port (9100 / custom) AND USB Windows Spooler',
    'echo   4. Inbox Dir: %MP_INBOX%',
    'echo ========================================================================',
    'echo.',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$raw = Get-Content -LiteralPath $env:MP_SELF -Encoding UTF8 -Raw; $m = \'#__PS_\' + \'BRIDGE_START__\'; $i = $raw.IndexOf($m); if ($i -lt 0) { Write-Host \'Bridge marker missing\' -ForegroundColor Red; exit 1 }; $code = $raw.Substring($i + $m.Length); & ([scriptblock]::Create($code))"',
    'echo.',
    'echo Bridge stopped. Press any key to close.',
    'pause',
    'exit /b',
    '#__PS_BRIDGE_START__',
    '$ErrorActionPreference = "Continue"',
    'try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}',
    `[string]$ServerUrl = "${serverUrl}".TrimEnd("/")`,
    `[string]$PairingToken = "${pairingToken}"`,
    `[string]$RestaurantId = "${restaurantId}"`,
    `[string]$DefaultIp = "${ipAddress}"`,
    `[int]$DefaultPort = ${port}`,
    `[string]$DefaultPrinterName = "${printerName}"`,
    '[string]$InboxDir = $env:MP_INBOX',
    'if (-not $InboxDir) { $InboxDir = Join-Path $env:USERPROFILE "Downloads\\MenuPlus-POS-Inbox" }',
    'if (-not (Test-Path $InboxDir)) { New-Item -ItemType Directory -Path $InboxDir -Force | Out-Null }',
    '',
    'if (-not $PairingToken) {',
    '  $PairingToken = (Read-Host "Paste your Menu Plus Pairing Token (or press Enter for Local-only mode)").Trim()',
    '}',
    '',
    'Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"',
    'using System;',
    'using System.Collections.Generic;',
    'using System.Drawing;',
    'using System.Drawing.Imaging;',
    'using System.Drawing.Text;',
    'using System.Runtime.InteropServices;',
    'public class RawPrinterHelper {',
    '  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]',
    '  public class DOCINFOA {',
    '    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;',
    '    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;',
    '    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;',
    '  }',
    '  [DllImport("winspool.Drv", EntryPoint="OpenPrinterA", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true)]',
    '  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);',
    '  [DllImport("winspool.Drv", EntryPoint="ClosePrinter", SetLastError=true, ExactSpelling=true)]',
    '  public static extern bool ClosePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint="StartDocPrinterA", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true)]',
    '  public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);',
    '  [DllImport("winspool.Drv", EntryPoint="EndDocPrinter", SetLastError=true, ExactSpelling=true)]',
    '  public static extern bool EndDocPrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint="StartPagePrinter", SetLastError=true, ExactSpelling=true)]',
    '  public static extern bool StartPagePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint="EndPagePrinter", SetLastError=true, ExactSpelling=true)]',
    '  public static extern bool EndPagePrinter(IntPtr hPrinter);',
    '  [DllImport("winspool.Drv", EntryPoint="WritePrinter", SetLastError=true, ExactSpelling=true)]',
    '  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);',
    '  public static bool SendBytes(string printerName, byte[] bytes) {',
    '    IntPtr hPrinter;',
    '    if (!OpenPrinter(printerName.Normalize(), out hPrinter, IntPtr.Zero)) return false;',
    '    try {',
    '      DOCINFOA di = new DOCINFOA(); di.pDocName = "MenuPlus Receipt"; di.pDataType = "RAW";',
    '      if (!StartDocPrinter(hPrinter, 1, di)) return false;',
    '      try {',
    '        if (!StartPagePrinter(hPrinter)) return false;',
    '        IntPtr ptr = Marshal.AllocCoTaskMem(bytes.Length);',
    '        try {',
    '          Marshal.Copy(bytes, 0, ptr, bytes.Length);',
    '          int written = 0;',
    '          return WritePrinter(hPrinter, ptr, bytes.Length, out written);',
    '        } finally { Marshal.FreeCoTaskMem(ptr); EndPagePrinter(hPrinter); }',
    '      } finally { EndDocPrinter(hPrinter); }',
    '    } finally { ClosePrinter(hPrinter); }',
    '  }',
    '}',
    'public static class ArabicRasterHelper {',
    '  private static bool HasArabic(string s) {',
    '    if (string.IsNullOrEmpty(s)) return false;',
    '    for (int i = 0; i < s.Length; i++) {',
    '      char c = s[i];',
    '      if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) || (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) || (c >= 0xFE70 && c <= 0xFEFF)) return true;',
    '    }',
    '    return false;',
    '  }',
    '  public static byte[] RenderTextToEscPos(string text, bool paper58, bool autoCut) {',
    '    int width = paper58 ? 384 : 576;',
    '    int widthBytes = width / 8;',
    '    int padX = paper58 ? 10 : 16;',
    '    int contentW = width - (padX * 2);',
    '    float basePt = paper58 ? 15f : 18f;',
    '    float headPt = paper58 ? 18f : 22f;',
    '    string normalized = (text ?? "").Replace("\\r\\n", "\\n").Replace("\\r", "\\n");',
    '    string[] lines = normalized.Split(new char[] { \'\\n\' });',
    '    using (Bitmap measureBmp = new Bitmap(width, 16, PixelFormat.Format32bppArgb))',
    '    using (Graphics mg = Graphics.FromImage(measureBmp))',
    '    using (Font bodyFont = new Font("Tahoma", basePt, FontStyle.Regular, GraphicsUnit.Pixel))',
    '    using (Font boldFont = new Font("Tahoma", headPt, FontStyle.Bold, GraphicsUnit.Pixel))',
    '    using (Font subBoldFont = new Font("Tahoma", basePt, FontStyle.Bold, GraphicsUnit.Pixel)) {',
    '      mg.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;',
    '      bool textHasArabic = HasArabic(normalized);',
    '      int[] heights = new int[lines.Length];',
    '      int nonEmptySeen = 0;',
    '      int totalH = 16;',
    '      for (int i = 0; i < lines.Length; i++) {',
    '        string line = lines[i];',
    '        string trimmed = line.Trim();',
    '        if (trimmed.Length == 0) { heights[i] = paper58 ? 10 : 12; totalH += heights[i]; continue; }',
    '        bool isSep = trimmed.StartsWith("---") || trimmed.StartsWith("===");',
    '        if (isSep) { heights[i] = 12; totalH += heights[i]; continue; }',
    '        nonEmptySeen++;',
    '        Font f = (nonEmptySeen <= 2) ? boldFont : (trimmed.StartsWith("[") || trimmed.StartsWith("*") || trimmed.StartsWith("#") ? subBoldFont : bodyFont);',
    '        StringFormat sf = new StringFormat();',
    '        if (HasArabic(line) || textHasArabic) sf.FormatFlags = StringFormatFlags.DirectionRightToLeft;',
    '        sf.Alignment = (nonEmptySeen <= 3) ? StringAlignment.Center : StringAlignment.Near;',
    '        SizeF sz = mg.MeasureString(trimmed, f, contentW, sf);',
    '        sf.Dispose();',
    '        int lh = Math.Max(22, (int)Math.Ceiling(sz.Height) + 6);',
    '        heights[i] = lh;',
    '        totalH += lh;',
    '      }',
    '      totalH += 20;',
    '      if (totalH > 4096) totalH = 4096;',
    '      using (Bitmap bmp = new Bitmap(width, totalH, PixelFormat.Format32bppArgb))',
    '      using (Graphics g = Graphics.FromImage(bmp))',
    '      using (SolidBrush brush = new SolidBrush(Color.Black))',
    '      using (Pen sepPen = new Pen(Color.Black, 2f)) {',
    '        g.Clear(Color.White);',
    '        g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;',
    '        int y = 12;',
    '        nonEmptySeen = 0;',
    '        for (int i = 0; i < lines.Length && y < totalH; i++) {',
    '          string line = lines[i];',
    '          string trimmed = line.Trim();',
    '          int lh = heights[i];',
    '          if (trimmed.Length == 0) { y += lh; continue; }',
    '          bool isSep = trimmed.StartsWith("---") || trimmed.StartsWith("===");',
    '          if (isSep) {',
    '            int ly = y + (lh / 2);',
    '            if (trimmed.StartsWith("===")) { g.DrawLine(sepPen, padX, ly - 1, width - padX, ly - 1); g.DrawLine(sepPen, padX, ly + 2, width - padX, ly + 2); }',
    '            else { g.DrawLine(sepPen, padX, ly, width - padX, ly); }',
    '            y += lh; continue;',
    '          }',
    '          nonEmptySeen++;',
    '          Font f = (nonEmptySeen <= 2) ? boldFont : (trimmed.StartsWith("[") || trimmed.StartsWith("*") || trimmed.StartsWith("#") ? subBoldFont : bodyFont);',
    '          StringFormat sf = new StringFormat();',
    '          if (HasArabic(line) || textHasArabic) sf.FormatFlags = StringFormatFlags.DirectionRightToLeft;',
    '          sf.Alignment = (nonEmptySeen <= 3) ? StringAlignment.Center : StringAlignment.Near;',
    '          RectangleF rect = new RectangleF(padX, y, contentW, lh + 4);',
    '          g.DrawString(trimmed, f, brush, rect, sf);',
    '          sf.Dispose();',
    '          y += lh;',
    '        }',
    '        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, width, totalH), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);',
    '        int stride = bd.Stride;',
    '        byte[] pixels = new byte[stride * totalH];',
    '        Marshal.Copy(bd.Scan0, pixels, 0, pixels.Length);',
    '        bmp.UnlockBits(bd);',
    '        List<byte> outBytes = new List<byte>();',
    '        outBytes.Add(0x1B); outBytes.Add(0x40);',
    '        int maxBand = 256;',
    '        for (int y0 = 0; y0 < totalH; y0 += maxBand) {',
    '          int bh = Math.Min(maxBand, totalH - y0);',
    '          outBytes.Add(0x1D); outBytes.Add(0x76); outBytes.Add(0x30); outBytes.Add(0x00);',
    '          outBytes.Add((byte)(widthBytes & 0xFF)); outBytes.Add((byte)((widthBytes >> 8) & 0xFF));',
    '          outBytes.Add((byte)(bh & 0xFF)); outBytes.Add((byte)((bh >> 8) & 0xFF));',
    '          for (int ry = 0; ry < bh; ry++) {',
    '            int rowOff = (y0 + ry) * stride;',
    '            for (int bx = 0; bx < widthBytes; bx++) {',
    '              byte packed = 0;',
    '              for (int bit = 0; bit < 8; bit++) {',
    '                int px = (bx * 8) + bit;',
    '                int idx = rowOff + (px * 4);',
    '                int b = pixels[idx]; int gr = pixels[idx + 1]; int r = pixels[idx + 2];',
    '                double lum = (0.299 * r) + (0.587 * gr) + (0.114 * b);',
    '                if (lum < 185.0) packed |= (byte)(0x80 >> bit);',
    '              }',
    '              outBytes.Add(packed);',
    '            }',
    '          }',
    '        }',
    '        outBytes.Add(0x0A); outBytes.Add(0x0A); outBytes.Add(0x0A);',
    '        if (autoCut) { outBytes.Add(0x1D); outBytes.Add(0x56); outBytes.Add(0x42); outBytes.Add(0x00); }',
    '        return outBytes.ToArray();',
    '      }',
    '    }',
    '  }',
    '}',
    '"@',
    '',
    'function Get-TargetWindowsPrinter([string]$preferred) {',
    '  $all = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)',
    '  if ($preferred) {',
    '    $exact = $all | Where-Object { $_.Name -eq $preferred } | Select-Object -First 1',
    '    if ($exact) { return $exact.Name }',
    '    $partial = $all | Where-Object { $_.Name -like "*$preferred*" } | Select-Object -First 1',
    '    if ($partial) { return $partial.Name }',
    '  }',
    '  $def = $all | Where-Object { $_.Default -eq $true } | Select-Object -First 1',
    '  if ($def) { return $def.Name }',
    '  $first = $all | Select-Object -First 1',
    '  if ($first) { return $first.Name }',
    '  return ""',
    '}',
    '',
    'function Convert-SafePort($raw) {',
    '  if ($null -eq $raw) { return 0 }',
    '  $parsed = 0',
    '  if ([int]::TryParse([string]$raw, [ref]$parsed) -and $parsed -ge 1 -and $parsed -le 65535) { return $parsed }',
    '  return 0',
    '}',
    '',
    'function Test-TcpPort([string]$ip, [int]$port) {',
    '  $safePort = Convert-SafePort $port',
    '  if ($safePort -lt 1) { $safePort = 9100 }',
    '  $sw = [System.Diagnostics.Stopwatch]::StartNew()',
    '  $client = New-Object System.Net.Sockets.TcpClient',
    '  try {',
    '    $iar = $client.BeginConnect($ip, $safePort, $null, $null)',
    '    if (-not $iar.AsyncWaitHandle.WaitOne(2500, $false)) {',
    '      return @{ ok = $false; reason = "Timeout"; error = ("Timeout connecting to " + $ip + ":" + $safePort) }',
    '    }',
    '    $client.EndConnect($iar)',
    '    $sw.Stop()',
    '    return @{ ok = $true; latencyMs = [int]$sw.ElapsedMilliseconds }',
    '  } catch {',
    '    $se = $_.Exception',
    '    if ($se.InnerException -is [System.Net.Sockets.SocketException]) { $se = $se.InnerException }',
    '    if ($se -is [System.Net.Sockets.SocketException] -and $se.SocketErrorCode -eq [System.Net.Sockets.SocketError]::ConnectionRefused) {',
    '      return @{ ok = $false; reason = "Connection Refused"; error = ("Connection Refused at " + $ip + ":" + $safePort) }',
    '    }',
    '    return @{ ok = $false; reason = "Network Error"; error = ($se.Message) }',
    '  } finally { $client.Close() }',
    '}',
    '',
    'function Send-EscPosPayload([byte[]]$rawBytes, [string]$ip, [int]$port, [string]$printerLabel, [int]$copies = 1) {',
    '  if (-not $ip) { $ip = $DefaultIp }',
    '  if (-not $port -or $port -lt 1) { $port = $DefaultPort }',
    '  if (-not $port -or $port -lt 1) { $port = 9100 }',
    '  $safeCopies = [Math]::Max(1, [Math]::Min(5, $copies))',
    '  if ($ip) {',
    '    for ($c = 0; $c -lt $safeCopies; $c++) {',
    '      $client = New-Object System.Net.Sockets.TcpClient',
    '      try {',
    '        $iar = $client.BeginConnect($ip, $port, $null, $null)',
    '        if (-not $iar.AsyncWaitHandle.WaitOne(4000, $false)) { throw ("Timeout connecting to " + $ip + ":" + $port) }',
    '        try {',
    '          $client.EndConnect($iar)',
    '        } catch {',
    '          $se = $_.Exception',
    '          if ($se.InnerException -is [System.Net.Sockets.SocketException]) { $se = $se.InnerException }',
    '          if ($se -is [System.Net.Sockets.SocketException] -and $se.SocketErrorCode -eq [System.Net.Sockets.SocketError]::ConnectionRefused) {',
    '            throw ("Connection Refused at " + $ip + ":" + $port)',
    '          }',
    '          throw ("Network error at " + $ip + ":" + $port + " - " + $se.Message)',
    '        }',
    '        $stream = $client.GetStream()',
    '        $stream.Write($rawBytes, 0, $rawBytes.Length)',
    '        $stream.Flush(); $stream.Close()',
    '      } finally { $client.Close() }',
    '    }',
    '    return ("TCP " + $ip + ":" + $port + " (" + $safeCopies + "x)")',
    '  }',
    '  $winPrinter = Get-TargetWindowsPrinter $printerLabel',
    '  if (-not $winPrinter) { throw "No Windows USB printer installed and no LAN IP specified." }',
    '  for ($c = 0; $c -lt $safeCopies; $c++) {',
    '    $sent = [RawPrinterHelper]::SendBytes($winPrinter, $rawBytes)',
    '    if (-not $sent) { throw ("Windows Spooler rejected raw job for " + $winPrinter) }',
    '  }',
    '  return ("USB Spooler (" + $winPrinter + ", " + $safeCopies + "x)")',
    '}',
    '',
    '$listener = New-Object System.Net.HttpListener',
    '$listener.Prefixes.Add("http://127.0.0.1:9191/")',
    '$listener.Prefixes.Add("http://localhost:9191/")',
    '$listener.Start()',
    'Write-Host "[OK] Local Bridge listening on http://127.0.0.1:9191" -ForegroundColor Green',
    'Write-Host ("[OK] Local Inbox: " + $InboxDir) -ForegroundColor Gray',
    'if ($PairingToken -and $ServerUrl) {',
    '  Write-Host ("[Check] Verifying connection to " + $ServerUrl + " ...") -ForegroundColor Yellow',
    '  try {',
    '    $initPoll = Invoke-RestMethod -Uri ($ServerUrl + "/api/printers/bridge/poll?token=" + [Uri]::EscapeDataString($PairingToken)) -Method Get -TimeoutSec 6',
    '    if ($initPoll -and $initPoll.restaurant) {',
    '      $RestaurantId = [string]$initPoll.restaurant.id',
    '      Write-Host ("[OK] Connected -> " + $initPoll.restaurant.name + " (" + $RestaurantId + ")") -ForegroundColor Cyan',
    '    }',
    '  } catch {',
    '    Write-Host ("[WARN] Initial cloud check failed (will keep retrying): " + $_.Exception.Message) -ForegroundColor Yellow',
    '  }',
    '} else {',
    '  Write-Host "[INFO] Cloud Poller inactive (no token). Local HTTP bridge active." -ForegroundColor Yellow',
    '}',
    '',
    '$ctxTask = $listener.GetContextAsync()',
    '$lastPoll = [DateTime]::MinValue',
    'while ($listener.IsListening) {',
    '  $wait = [System.Threading.Tasks.Task]::WhenAny($ctxTask, [System.Threading.Tasks.Task]::Delay(2200))',
    '  $wait.Wait()',
    '  if ($ctxTask.IsCompleted) {',
    '    try {',
    '      $ctx = $ctxTask.Result',
    '      $ctxTask = $listener.GetContextAsync()',
    '      $req = $ctx.Request; $res = $ctx.Response',
    '      $res.Headers.Add("Access-Control-Allow-Origin", "*")',
    '      $res.Headers.Add("Access-Control-Allow-Headers", "Content-Type")',
    '      $res.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")',
    '      if ($req.HttpMethod -eq "OPTIONS") { $res.StatusCode = 204; $res.Close(); continue }',
    '      if ($req.Url.AbsolutePath -eq "/status") {',
    '        $stJson = @{ ok = $true; platform = "Windows Cloud+LAN Bridge"; version = "2.2"; restaurantId = $RestaurantId } | ConvertTo-Json -Compress',
    '        $b = [System.Text.Encoding]::UTF8.GetBytes($stJson)',
    '        $res.ContentType = "application/json"; $res.OutputStream.Write($b, 0, $b.Length); $res.Close(); continue',
    '      }',
    '      if ($req.Url.AbsolutePath -eq "/test-tcp" -and $req.HttpMethod -eq "POST") {',
    '        $srT = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)',
    '        $bodyT = $srT.ReadToEnd() | ConvertFrom-Json',
    '        $tPort = Convert-SafePort $bodyT.port',
    '        $tRes = Test-TcpPort ([string]$bodyT.ipAddress) $tPort',
    '        if (-not $tRes.ok) { $res.StatusCode = 502 }',
    '        $tb = [System.Text.Encoding]::UTF8.GetBytes(($tRes | ConvertTo-Json -Compress))',
    '        $res.ContentType = "application/json"; $res.OutputStream.Write($tb, 0, $tb.Length); $res.Close(); continue',
    '      }',
    '      if ($req.Url.AbsolutePath -eq "/print" -and $req.HttpMethod -eq "POST") {',
    '        try {',
    '          $sr = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)',
    '          $body = $sr.ReadToEnd() | ConvertFrom-Json',
    '          [byte[]]$raw = $null',
    '          if ($body.escposBase64) {',
    '            $raw = [Convert]::FromBase64String([string]$body.escposBase64)',
    '          } elseif ($body.receiptText) {',
    '            $is58 = ([string]$body.paperWidth -eq "58mm")',
    '            $raw = [ArabicRasterHelper]::RenderTextToEscPos([string]$body.receiptText, $is58, $true)',
    '          } else {',
    '            throw "Missing escposBase64 or receiptText payload"',
    '          }',
    '          $pPort = Convert-SafePort $body.port',
    '          $pCopies = if ($body.copies) { [Math]::Max(1, [Math]::Min(5, [int]$body.copies)) } else { 1 }',
    '          $targetDesc = Send-EscPosPayload $raw ([string]$body.ipAddress) $pPort ([string]$body.printerName) $pCopies',
    '          Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] LOCAL PRINT (" + $raw.Length + " bytes) -> " + $targetDesc) -ForegroundColor Green',
    '          $okB = [System.Text.Encoding]::UTF8.GetBytes((@{ ok = $true; target = $targetDesc } | ConvertTo-Json -Compress))',
    '          $res.ContentType = "application/json"; $res.OutputStream.Write($okB, 0, $okB.Length)',
    '        } catch {',
    '          $res.StatusCode = 500',
    '          $msg = $_.Exception.Message',
    '          $errJson = @{ ok = $false; error = $msg } | ConvertTo-Json -Compress',
    '          $errB = [System.Text.Encoding]::UTF8.GetBytes($errJson)',
    '          Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] LOCAL PRINT ERROR: " + $msg) -ForegroundColor Red',
    '          $res.ContentType = "application/json"; $res.OutputStream.Write($errB, 0, $errB.Length)',
    '        }',
    '        $res.Close(); continue',
    '      }',
    '      $res.StatusCode = 404; $res.Close()',
    '    } catch { $ctxTask = $listener.GetContextAsync() }',
    '  }',
    '  if ($PairingToken -and $ServerUrl -and (((Get-Date) - $lastPoll).TotalSeconds -ge 2.5)) {',
    '    $lastPoll = Get-Date',
    '    try {',
    '      $pollRes = Invoke-RestMethod -Uri ($ServerUrl + "/api/printers/bridge/poll?token=" + [Uri]::EscapeDataString($PairingToken)) -Method Get -TimeoutSec 6',
    '      if ($pollRes -and $pollRes.restaurant -and $pollRes.restaurant.id) { $RestaurantId = [string]$pollRes.restaurant.id }',
    '      if ($pollRes -and $pollRes.jobs) {',
    '        foreach ($job in $pollRes.jobs) {',
    '          $jPort = Convert-SafePort $job.port',
    '          if ($jPort -lt 1) { $jPort = 9100 }',
    '          $jIp = if ($job.ipAddress) { ([string]$job.ipAddress).Trim() } else { "" }',
    '          $jTarget = if ($jIp) { $jIp + ":" + $jPort } else { [string]$job.printerName }',
    '          try {',
    '            [byte[]]$bytes = $null',
    '            if ($job.escposIsRaster -eq $true -and $job.escposBase64) {',
    '              $bytes = [Convert]::FromBase64String([string]$job.escposBase64)',
    '            } elseif ($job.receiptText) {',
    '              try {',
    '                $is58j = ([string]$job.paperWidth -eq "58mm")',
    '                $bytes = [ArabicRasterHelper]::RenderTextToEscPos([string]$job.receiptText, $is58j, $true)',
    '              } catch {',
    '                $bytes = if ($job.escposBase64) { [Convert]::FromBase64String([string]$job.escposBase64) } else { [System.Text.Encoding]::UTF8.GetBytes([string]$job.receiptText + "`n`n`n") }',
    '              }',
    '            } elseif ($job.escposBase64) {',
    '              $bytes = [Convert]::FromBase64String([string]$job.escposBase64)',
    '            } else {',
    '              $bytes = [System.Text.Encoding]::UTF8.GetBytes([string]$job.receiptText + "`n`n`n")',
    '            }',
    '            $jCopies = if ($job.copies) { [Math]::Max(1, [Math]::Min(5, [int]$job.copies)) } else { 1 }',
    '            $desc = Send-EscPosPayload $bytes $jIp $jPort ([string]$job.printerName) $jCopies',
    '            Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] CLOUD JOB #" + $job.orderNumber + " (" + $job.departmentName + ") -> " + $desc) -ForegroundColor Cyan',
    '            try {',
    '              $snapFile = Join-Path $InboxDir ("print_" + $job.orderNumber + "_" + $job.id + ".json")',
    '              $job | Select-Object id, restaurantId, orderNumber, departmentName, ipAddress, port, receiptText, createdAt | ConvertTo-Json -Depth 6 | Set-Content -Path $snapFile -Encoding UTF8',
    '            } catch {}',
    '            $ackBody = @{ token = $PairingToken; jobId = $job.id; status = "printed"; target = $jTarget } | ConvertTo-Json -Compress',
    '            Invoke-RestMethod -Uri ($ServerUrl + "/api/printers/bridge/ack") -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($ackBody)) -TimeoutSec 6 | Out-Null',
    '          } catch {',
    '            $errMsg = $_.Exception.Message',
    '            Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] CLOUD JOB FAILED #" + $job.orderNumber + " (" + $jTarget + "): " + $errMsg) -ForegroundColor Red',
    '            try {',
    '              $failBody = @{ token = $PairingToken; jobId = $job.id; status = "failed"; errorReason = $errMsg; target = $jTarget } | ConvertTo-Json -Compress',
    '              Invoke-RestMethod -Uri ($ServerUrl + "/api/printers/bridge/ack") -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($failBody)) -TimeoutSec 6 | Out-Null',
    '            } catch {}',
    '          }',
    '        }',
    '      }',
    '    } catch {}',
    '  }',
    '}',
  ];

  triggerFileDownload('MenuPlus-Print-Bridge-Windows.bat', lines.join('\r\n'));
}

export function downloadUnixPrintBridgeSh(opts: PrintBridgeDownloadOptions = {}): void {
  const serverUrl = sanitizeShellLiteral(
    opts.serverUrl || (typeof window !== 'undefined' ? window.location.origin : '')
  );
  const pairingToken = sanitizeShellLiteral(opts.pairingToken);
  const printerName = sanitizeShellLiteral(opts.printerName);
  const ipAddress = sanitizeShellLiteral(opts.ipAddress);
  const port = Math.max(1, Math.min(65535, Number(opts.port) || 9100));

  const script = `#!/usr/bin/env bash
set -euo pipefail
echo "========================================================================"
echo "  Menu Plus - Full Thermal POS Print Bridge v2.0 (Mac / Linux)"
echo "  1. Cloud Auto-Poll Engine (Prints even when browser is closed!)"
echo "  2. Local Silent HTTP Server (http://127.0.0.1:9191)"
echo "  3. Supports LAN IP:Port (9100 / 9200 / custom) AND CUPS USB Printers"
echo "========================================================================"

exec python3 - <<'PY'
import base64, json, socket, subprocess, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SERVER_URL = ${JSON.stringify(serverUrl)}
PAIRING_TOKEN = ${JSON.stringify(pairingToken)}
DEFAULT_IP = ${JSON.stringify(ipAddress)}
DEFAULT_PORT = ${port}
DEFAULT_PRINTER = ${JSON.stringify(printerName)}

if not PAIRING_TOKEN and sys.stdin.isatty():
    try:
        PAIRING_TOKEN = input("Paste Menu Plus Pairing Token (or Enter for Local-only): ").strip()
    except EOFError:
        pass

def safe_port(val):
    try:
        p = int(val or 0)
        return p if 1 <= p <= 65535 else 0
    except Exception:
        return 0

def dispatch_raw(raw: bytes, ip: str, port: int, printer: str, copies: int = 1) -> str:
    target_ip = (ip or DEFAULT_IP or "").strip()
    target_port = safe_port(port) or safe_port(DEFAULT_PORT) or 9100
    safe_copies = max(1, min(5, int(copies or 1)))
    if target_ip:
        for _ in range(safe_copies):
            with socket.create_connection((target_ip, target_port), timeout=4) as sock:
                sock.sendall(raw)
        return f"TCP {target_ip}:{target_port} ({safe_copies}x)"
    target_printer = (printer or DEFAULT_PRINTER or "").strip()
    cmd = ["lp", "-o", "raw"] + (["-d", target_printer] if target_printer else [])
    for _ in range(safe_copies):
        subprocess.run(cmd, input=raw, check=True)
    return f"CUPS ({target_printer or 'default'}, {safe_copies}x)"

class BridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip("/") == "/status":
            body = json.dumps({"ok": True, "platform": f"{sys.platform} Cloud+LAN", "version": "2.1"}).encode()
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self):
        if self.path.rstrip("/") != "/print":
            self.send_response(404)
            self.end_headers()
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            raw = base64.b64decode(data.get("escposBase64", ""))
            desc = dispatch_raw(
                raw,
                data.get("ipAddress") or "",
                safe_port(data.get("port")),
                data.get("printerName") or "",
                int(data.get("copies") or 1),
            )
            print(f"[LOCAL PRINT] {len(raw)} bytes -> {desc}", flush=True)
            out = json.dumps({"ok": True}).encode()
            self.send_response(200)
        except Exception as exc:
            print(f"[LOCAL ERROR] {exc}", flush=True)
            out = json.dumps({"ok": False, "error": str(exc)}).encode()
            self.send_response(500)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(out)

def cloud_poller():
    if not SERVER_URL or not PAIRING_TOKEN:
        print("[INFO] Cloud poller inactive (no pairing token). Local HTTP bridge active.", flush=True)
        return
    print(f"[OK] Cloud poller connected -> {SERVER_URL} (Token: {PAIRING_TOKEN})", flush=True)
    while True:
        try:
            url = f"{SERVER_URL}/api/printers/bridge/poll?token={urllib.parse.quote(PAIRING_TOKEN)}"
            req = urllib.request.Request(url, headers={"Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=6) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for job in data.get("jobs", []):
                try:
                    raw = (
                        base64.b64decode(job["escposBase64"])
                        if job.get("escposBase64")
                        else (job.get("receiptText", "") + "\\n\\n\\n").encode("utf-8")
                    )
                    desc = dispatch_raw(
                        raw,
                        job.get("ipAddress") or "",
                        safe_port(job.get("port")),
                        job.get("printerName") or "",
                        int(job.get("copies") or 1),
                    )
                    print(f"[CLOUD JOB] #{job.get('orderNumber')} ({job.get('departmentName') or 'POS'}) -> {desc}", flush=True)
                    ack_req = urllib.request.Request(
                        f"{SERVER_URL}/api/printers/bridge/ack",
                        data=json.dumps({"token": PAIRING_TOKEN, "jobId": job["id"]}).encode("utf-8"),
                        headers={"Content-Type": "application/json"},
                        method="POST",
                    )
                    urllib.request.urlopen(ack_req, timeout=6).close()
                except Exception as job_err:
                    print(f"[CLOUD JOB ERROR] #{job.get('orderNumber')}: {job_err}", flush=True)
        except Exception:
            pass
        time.sleep(2.5)

server = ThreadingHTTPServer(("127.0.0.1", 9191), BridgeHandler)
threading.Thread(target=cloud_poller, daemon=True).start()
print("[OK] Local Bridge listening on http://127.0.0.1:9191", flush=True)
server.serve_forever()
PY
`;
  triggerFileDownload('MenuPlus-Print-Bridge-MacLinux.sh', script);
}

/**
 * Unified printer dispatch: uses Cloud/Local Print Bridge, LAN IP TCP, USB, or Serial ESC-POS
 * hardware if configured, or falls back cleanly to the isolated 80mm / 58mm thermal system print frame.
 */
export async function printOrderToRegisteredPrinter(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'
  > &
    Partial<Pick<Restaurant, 'taxNumber'>> & { id?: string },
  lang: Language,
  explicitCfg?: PrinterConfig,
  authToken?: string,
  categories?: MenuCategory[]
): Promise<{ method: 'network' | 'bridge' | 'usb' | 'serial' | 'system'; target?: string }> {
  const cfg: PrinterConfig = explicitCfg ||
    restaurant.printerConfig || {
      registered: false,
      printerName: '',
      connectionType: 'system',
      paperWidth: '80mm',
      autoPrintNewOrders: false,
      autoCut: true,
      copies: 1,
    };

  const baseCfg = cfg;
  const effectiveCfg: PrinterConfig = {
    ...baseCfg,
    fontSize: baseCfg.fontSize || restaurant.printerConfig?.fontSize || 'medium',
  };
  if (effectiveCfg.registered && (effectiveCfg.connectionType === 'network' || effectiveCfg.connectionType === 'bridge')) {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, effectiveCfg, categories);
    const escposBase64 = uint8ArrayToBase64(bytes);

    if (cfg.useLocalBridge !== false || cfg.connectionType === 'bridge') {
      try {
        await sendBytesToLocalBridge(bytes, cfg);
        return {
          method: 'bridge',
          target: cfg.ipAddress ? `${cfg.ipAddress}:${cfg.port || 9100}` : cfg.printerName || 'Local Bridge',
        };
      } catch (bridgeErr) {
        if (cfg.connectionType === 'bridge' && authToken && restaurant.id) {
          await queueCloudPrintJob(authToken, {
            restaurantId: restaurant.id,
            printerId: effectiveCfg.id || 'prt_1',
            printerName: effectiveCfg.printerName || 'Menu Plus Print Bridge',
            escposIsRaster: true,
            ipAddress: effectiveCfg.ipAddress,
            port: effectiveCfg.port || 9100,
            paperWidth: effectiveCfg.paperWidth,
            copies: effectiveCfg.copies || 1,
            orderId: order.id,
            orderNumber: order.orderNumber,
            receiptText: buildPlainReceiptText(order, restaurant, lang, effectiveCfg, categories),
            escposBase64,
            departmentItems: order.items,
            orderMeta: buildOrderMetaFromOrder(order),
          });
          return {
            method: 'bridge',
            target: effectiveCfg.ipAddress
              ? `Cloud Queue → ${effectiveCfg.ipAddress}:${effectiveCfg.port || 9100}`
              : 'Cloud Print Bridge Queue',
          };
        }
        if (effectiveCfg.connectionType === 'bridge' || !effectiveCfg.ipAddress || !authToken) {
          throw bridgeErr;
        }
      }
    }

    if (effectiveCfg.ipAddress && authToken) {
      try {
        await printNetworkEscPos(authToken, {
          restaurantId: restaurant.id,
          ipAddress: effectiveCfg.ipAddress,
          port: effectiveCfg.port || 9100,
          escposBase64,
        });
        return { method: 'network', target: `${effectiveCfg.ipAddress}:${effectiveCfg.port || 9100}` };
      } catch (tcpErr) {
        if (restaurant.id) {
          await queueCloudPrintJob(authToken, {
            restaurantId: restaurant.id,
            printerId: effectiveCfg.id || 'prt_1',
            printerName: effectiveCfg.printerName || 'LAN POS Printer',
            escposIsRaster: true,
            ipAddress: effectiveCfg.ipAddress,
            port: effectiveCfg.port || 9100,
            paperWidth: effectiveCfg.paperWidth,
            copies: effectiveCfg.copies || 1,
            orderId: order.id,
            orderNumber: order.orderNumber,
            receiptText: buildPlainReceiptText(order, restaurant, lang, effectiveCfg, categories),
            escposBase64,
            departmentItems: order.items,
            orderMeta: buildOrderMetaFromOrder(order),
          });
          return {
            method: 'bridge',
            target: `Cloud Queue → ${cfg.ipAddress}:${cfg.port || 9100}`,
          };
        }
        throw tcpErr;
      }
    }
  }

  if (effectiveCfg.registered && effectiveCfg.connectionType === 'usb') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, effectiveCfg, categories);
    await sendBytesOverWebUsb(bytes, effectiveCfg);
    return { method: 'usb', target: effectiveCfg.printerName || 'USB POS' };
  }

  if (effectiveCfg.registered && effectiveCfg.connectionType === 'serial') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, effectiveCfg, categories);
    await sendBytesOverSerial(bytes, effectiveCfg);
    return { method: 'serial', target: effectiveCfg.printerName || 'Serial POS' };
  }

  await printViaSystemThermalFrame(order, restaurant, lang, effectiveCfg, categories);
  return { method: 'system', target: cfg.printerName || 'System Print' };
}

export async function sendDepartmentTicketsToLocalBridge(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'id' | 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'
  > &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  tickets: DepartmentTicket[],
  lang: Language,
  options?: {
    bridgeUrl?: string;
    authToken?: string;
    categories?: MenuCategory[];
    printSystemFallback?: boolean;
    queueCloudWhenOffline?: boolean;
  }
): Promise<{
  sentBridge: number;
  queuedCloud: number;
  printedSystem: number;
  logs: Array<{ printerName: string; method: string; target?: string }>;
}> {
  const bridgeUrl = (options?.bridgeUrl || restaurant.printerConfig?.bridgeUrl || 'http://127.0.0.1:9191').replace(/\/+$/, '');
  const logs: Array<{ printerName: string; method: string; target?: string }> = [];
  let sentBridge = 0;
  let queuedCloud = 0;
  let printedSystem = 0;

  // Check local bridge once up-front to avoid multi-second timeouts per department
  const bridgeCheck = await checkLocalBridgeStatus(bridgeUrl);
  const systemFallbackTickets: DepartmentTicket[] = [];

  for (const tk of tickets) {
    const dept = tk.department;
    const ticketCfg: PrinterConfig = {
      ...(restaurant.printerConfig || {
        registered: true,
        printerName: '',
        connectionType: 'bridge' as const,
        paperWidth: '80mm' as const,
        fontSize: 'medium' as const,
        autoPrintNewOrders: true,
        autoCut: true,
        copies: 1,
      }),
      id: dept.id,
      printerName: dept.printerName || dept.name,
      ipAddress: dept.ipAddress || '',
      port: dept.port || 9100,
      paperWidth: dept.paperWidth || '80mm',
      fontSize: restaurant.printerConfig?.fontSize || 'medium',
      copies: Math.max(1, Math.min(5, dept.copies || 1)),
      ticketMode: dept.isCashier ? 'customer' : 'kitchen',
      showItemPrices: Boolean(dept.isCashier),
      bridgeUrl,
      useLocalBridge: true,
      registered: true,
    };

    const rasterBytes = buildEscPosReceiptBytes(
      tk.scopedOrder,
      restaurant,
      lang,
      ticketCfg,
      options?.categories
    );
    const escposBase64 = uint8ArrayToBase64(rasterBytes);
    const deptLabel = lang === 'ar' ? dept.name || dept.nameEn : dept.nameEn || dept.name;

    if (bridgeCheck.online) {
      try {
        const res = await fetch(`${bridgeUrl}/print`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ipAddress: dept.ipAddress || '',
            port: dept.port || 9100,
            printerName: dept.printerName || '',
            copies: ticketCfg.copies,
            escposBase64,
          }),
        });
        if (!res.ok) throw new Error('Bridge rejected job');
        sentBridge += 1;
        logs.push({
          printerName: `${deptLabel}${dept.printerName ? ` — ${dept.printerName}` : ''}`,
          method: dept.ipAddress ? 'lan_bridge' : 'usb_bridge',
          target: dept.ipAddress ? `${dept.ipAddress}:${dept.port || 9100}` : dept.printerName || 'USB',
        });
        continue;
      } catch {
        // Fall through to cloud queue / system fallback below
      }
    }

    if (options?.queueCloudWhenOffline && options?.authToken && restaurant.id) {
      try {
        await queueCloudPrintJob(options.authToken, {
          restaurantId: restaurant.id,
          printerId: dept.id,
          printerName: dept.printerName || deptLabel,
          departmentId: dept.id,
          departmentName: deptLabel,
          ticketMode: ticketCfg.ticketMode,
          isCashier: Boolean(dept.isCashier),
          escposIsRaster: true,
          ipAddress: dept.ipAddress || undefined,
          port: dept.port || 9100,
          paperWidth: ticketCfg.paperWidth,
          copies: ticketCfg.copies,
          orderId: order.id,
          orderNumber: order.orderNumber,
          receiptText: buildPlainReceiptText(
            tk.scopedOrder,
            restaurant,
            lang,
            ticketCfg,
            options?.categories
          ),
          escposBase64,
          departmentItems: tk.items,
          orderMeta: buildOrderMetaFromOrder(order),
        });
        queuedCloud += 1;
        logs.push({
          printerName: `${deptLabel}${dept.printerName ? ` — ${dept.printerName}` : ''}`,
          method: 'cloud_queue',
          target: dept.ipAddress ? `${dept.ipAddress}:${dept.port || 9100}` : 'Bridge Queue',
        });
      } catch {
        // Ignore cloud queue failure so system thermal fallback still executes
      }
    }

    systemFallbackTickets.push(tk);
  }

  if (options?.printSystemFallback !== false && systemFallbackTickets.length > 0) {
    await printDepartmentTicketsViaSystemFrame(
      order,
      restaurant,
      systemFallbackTickets,
      lang,
      restaurant.printerConfig?.paperWidth,
      restaurant.printerConfig?.fontSize
    );
    printedSystem = systemFallbackTickets.length;
    for (const tk of systemFallbackTickets) {
      const deptLabel =
        lang === 'ar' ? tk.department.name || tk.department.nameEn : tk.department.nameEn || tk.department.name;
      logs.push({
        printerName: `${deptLabel} (${tk.items.length})`,
        method: 'thermal_system',
        target: tk.department.paperWidth || '80mm',
      });
    }
  }

  return { sentBridge, queuedCloud, printedSystem, logs };
}

export async function printOrderAcrossPrinters(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'id' | 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig' | 'printers' | 'kitchenDepartments'
  > &
    Partial<Pick<Restaurant, 'taxNumber'>>,
  lang: Language,
  menuItems?: MenuItem[],
  autoPrintOnly = false,
  authToken?: string,
  categories?: MenuCategory[]
): Promise<{ printedCount: number; logs: Array<{ printerName: string; method: string; target?: string }> }> {
  const configuredList =
    Array.isArray(restaurant.printers) && restaurant.printers.length > 0
      ? restaurant.printers
      : restaurant.printerConfig
      ? [restaurant.printerConfig]
      : [];

  const targets = autoPrintOnly
    ? configuredList.filter(
        (p) => p.registered && p.autoPrintNewOrders && p.printTrigger !== 'manual'
      )
    : configuredList.length > 0
    ? configuredList
    : [
        {
          registered: false,
          printerName: '',
          connectionType: 'system' as const,
          paperWidth: '80mm' as const,
          autoPrintNewOrders: false,
          autoCut: true,
          copies: 1,
          isPrimary: true,
        },
      ];

  let printedCount = 0;
  const logs: Array<{ printerName: string; method: string; target?: string }> = [];
  const systemTargets: Array<{ cfg: PrinterConfig; scopedOrder: CustomerOrder }> = [];

  for (const cfg of targets) {
    const effectiveCfg: PrinterConfig = {
      ...cfg,
      fontSize: cfg.fontSize || restaurant.printerConfig?.fontSize || 'medium',
    };
    const scopedOrder = filterOrderForPrinter(order, effectiveCfg, menuItems, categories);
    if (!scopedOrder) continue;
    if (!effectiveCfg.registered || effectiveCfg.connectionType === 'system') {
      systemTargets.push({ cfg: effectiveCfg, scopedOrder });
      continue;
    }
    const res = await printOrderToRegisteredPrinter(scopedOrder, restaurant, lang, effectiveCfg, authToken, categories);
    printedCount += 1;
    logs.push({
      printerName: effectiveCfg.printerName || (effectiveCfg.isPrimary ? 'طابعة الكاشير' : 'طابعة القسم'),
      method: res.method,
      target: res.target,
    });
  }

  // If multiple browser-system printers matched, combine them in one cut-separated thermal print job
  if (systemTargets.length === 1) {
    const { cfg, scopedOrder } = systemTargets[0];
    await printViaSystemThermalFrame(scopedOrder, restaurant, lang, cfg, categories);
    printedCount += 1;
    logs.push({
      printerName: cfg.printerName || (cfg.isPrimary ? 'طابعة الكاشير' : 'طابعة القسم'),
      method: 'system',
      target: cfg.paperWidth || '80mm',
    });
  } else if (systemTargets.length > 1) {
    const syntheticTickets: DepartmentTicket[] = systemTargets.map(({ cfg, scopedOrder }, idx) => ({
      key: cfg.id || `sys_${idx}`,
      department: {
        id: cfg.id || `sys_${idx}`,
        name: cfg.printerName || (cfg.isPrimary ? 'الكاشير' : `قسم ${idx + 1}`),
        nameEn: cfg.printerName || (cfg.isPrimary ? 'Cashier' : `Dept ${idx + 1}`),
        printerName: cfg.printerName || '',
        paperWidth: cfg.paperWidth || '80mm',
        copies: cfg.copies || 1,
        ticketMode: cfg.ticketMode === 'kitchen' || cfg.showItemPrices === false ? 'kitchen' : 'customer',
        isCashier: Boolean(cfg.isPrimary),
        autoPrint: Boolean(cfg.autoPrintNewOrders),
        categoryIds: cfg.categoryIds || [],
        enabled: true,
      },
      items: scopedOrder.items,
      scopedOrder,
    }));
    await printDepartmentTicketsViaSystemFrame(
      order,
      restaurant,
      syntheticTickets,
      lang,
      restaurant.printerConfig?.paperWidth,
      restaurant.printerConfig?.fontSize
    );
    printedCount += syntheticTickets.length;
    for (const tk of syntheticTickets) {
      logs.push({
        printerName: tk.department.name,
        method: 'system',
        target: tk.department.paperWidth,
      });
    }
  }

  return { printedCount, logs };
}
