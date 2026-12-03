import type {
  CustomerOrder,
  Language,
  MenuCategory,
  MenuItem,
  PrinterConfig,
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
  const pxWidth = paper58 ? 384 : 576; // 203 DPI standard thermal width (must be multiple of 8)
  const pad = paper58 ? 10 : 16;
  const scale = paper58 ? 0.72 : 1;
  const deptGroups = isKitchenTicket ? groupOrderItemsByDepartment(order, categories, lang) : [];
  const estHeight = Math.round(
    (560 +
      order.items.length * 60 +
      deptGroups.length * 42 +
      (taxNum ? 34 : 0) +
      (order.fulfillmentType === 'delivery' ? 110 : 15) +
      (showHeader ? 36 : 0) +
      (showFooter ? 40 : 0) +
      (isCancelled ? 160 : 0)) *
      scale
  );

  const canvas = document.createElement('canvas');
  canvas.width = pxWidth;
  canvas.height = Math.max(360, estHeight);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.direction = isAr ? 'rtl' : 'ltr';

  const startX = isAr ? pxWidth - pad : pad;
  const endX = isAr ? pad : pxWidth - pad;
  const f = (sz: number) => `${Math.max(12, Math.round(sz * scale))}px Cairo, Tahoma, sans-serif`;
  const fb = (sz: number) => `bold ${Math.max(12, Math.round(sz * scale))}px Cairo, Tahoma, sans-serif`;
  const fm = (sz: number) => `bold ${Math.max(11, Math.round(sz * scale))}px monospace`;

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
  ctx.fillText(isAr ? restaurant.name : restaurant.nameEn, pxWidth / 2, y);
  y += Math.round(26 * scale);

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
    ctx.fillText(restaurant.address, pxWidth / 2, y);
    y += Math.round(22 * scale);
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
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(label, startX, y);
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(value, endX, y);
    y += Math.round(25 * scale);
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
        ctx.fillText(`${line.quantity} × ${isAr ? line.name : line.nameEn}`, startX, y);
        y += Math.round(28 * scale);
      }
      y += Math.round(6 * scale);
    }
  } else {
    for (const line of order.items) {
      ctx.font = fb(18);
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillText(`${line.quantity} × ${isAr ? line.name : line.nameEn}`, startX, y);
      if (showPrices) {
        ctx.textAlign = isAr ? 'left' : 'right';
        ctx.fillText(`${order.currency}${line.lineTotal.toFixed(2)}`, endX, y);
      }
      y += Math.round(24 * scale);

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

async function sendBytesOverWebUsb(bytes: Uint8Array, cfg: Partial<PrinterConfig>): Promise<void> {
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

async function sendBytesOverSerial(bytes: Uint8Array, cfg: Partial<PrinterConfig>): Promise<void> {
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
  copies = 1
): Promise<void> {
  const safeCopies = Math.max(1, Math.min(5, copies || 1));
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
  body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Cairo, Tahoma, monospace; font-size: ${paperWidth === '58mm' ? '10px' : '12px'}; }
  .sheet { width: ${paperWidth === '58mm' ? '52mm' : '74mm'}; margin: 0 auto; padding: 4px 2px; }
  .head { font-weight: 800; font-size: 13px; text-align: center; border-bottom: 1px dashed #222; padding-bottom: 5px; margin-bottom: 6px; }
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
            <div class="row bold" style="font-size:13px;">
              <span>${it.quantity} × ${escapeHtml(isAr ? it.name : it.nameEn)}</span>
            </div>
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
  @page { size: ${paper} auto; margin: 2mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Cairo, Tahoma, Arial, sans-serif; font-size: ${paper === '58mm' ? '10px' : '12px'}; line-height: 1.45; }
  .sheet { width: ${paper === '58mm' ? '52mm' : '74mm'}; margin: 0 auto; padding: 4px 2px; }
  .center { text-align: center; }
  .pb { padding-bottom: 8px; border-bottom: 1px dashed #222; }
  .cancel-banner { background: #000; color: #fff; font-weight: 900; font-size: ${paper === '58mm' ? '11px' : '13px'}; text-align: center; padding: 5px 4px; margin: 4px 0 6px; border: 2px solid #000; letter-spacing: 0.5px; }
  .dept-title { font-size: 11px; font-weight: 800; background: #eee; padding: 2px 6px; margin: 4px auto; display: inline-block; }
  .dept-band { background: #000; color: #fff; font-weight: 800; font-size: 11px; text-align: center; padding: 3px 4px; margin: 6px 0 5px; }
  .logo { width: ${paper === '58mm' ? '38px' : '48px'}; height: ${paper === '58mm' ? '38px' : '48px'}; border-radius: 50%; object-fit: cover; margin: 0 auto 5px; display: block; border: 1px solid #bbb; filter: grayscale(100%) contrast(120%); }
  .title { font-size: ${paper === '58mm' ? '13px' : '16px'}; font-weight: 800; }
  .sub { font-size: 10px; color: #222; }
  .mono { font-family: monospace; font-size: 11px; }
  .order-no { font-weight: 800; font-size: 13px; margin-top: 4px; font-family: monospace; }
  .date { font-size: 10px; color: #444; font-family: monospace; }
  .section { padding: 7px 0; border-bottom: 1px dashed #222; }
  .row { display: flex; justify-content: space-between; gap: 6px; }
  .row.bold { font-weight: 700; }
  .row.head { font-size: 10px; font-weight: 800; border-bottom: 1px solid #ccc; padding-bottom: 3px; margin-bottom: 4px; }
  .item { margin-bottom: 5px; }
  .unit { font-size: 10px; color: #444; }
  .note { margin-top: 4px; font-size: 10px; }
  .row.grand { font-size: ${paper === '58mm' ? '13px' : '15px'}; font-weight: 800; border-top: 1px solid #222; margin-top: 4px; padding-top: 4px; }
  .foot { padding-top: 8px; font-size: 10px; }
  .bars { letter-spacing: 2px; font-weight: 800; font-family: monospace; }
  .thanks { margin-top: 4px; font-weight: 700; }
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

export function filterOrderForPrinter(
  order: CustomerOrder,
  cfg: PrinterConfig,
  menuItems?: MenuItem[]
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
  const filteredItems = order.items.filter((line) => {
    const catId = line.categoryId || itemCatMap.get(line.itemId);
    return catId ? allowedCats.has(catId) : false;
  });
  if (filteredItems.length === 0) {
    return null;
  }
  const subtotal = Number(
    filteredItems.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0).toFixed(2)
  );
  const grandTotal = Number(
    filteredItems.reduce((sum, l) => sum + l.lineTotal, 0).toFixed(2)
  );
  const totalDiscount = Number(Math.max(0, subtotal - grandTotal).toFixed(2));
  return {
    ...order,
    items: filteredItems,
    subtotal,
    totalDiscount,
    grandTotal,
  };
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
  const printerName = sanitizeShellLiteral(opts.printerName);
  const ipAddress = sanitizeShellLiteral(opts.ipAddress);
  const port = Math.max(1, Math.min(65535, Number(opts.port) || 9100));

  const lines = [
    '@echo off',
    'title Menu Plus Print Bridge v2.0 (Cloud + LAN + USB Spooler)',
    'color 0E',
    'echo ========================================================================',
    'echo   Menu Plus - Full Thermal POS Print Bridge v2.0 (Windows)',
    'echo   1. Cloud Auto-Poll Engine (Prints even when browser is closed!)',
    'echo   2. Local Silent HTTP Server (http://127.0.0.1:9191)',
    'echo   3. Supports LAN IP:Port (9100 / 9200 / custom) AND USB Windows Spooler',
    'echo ========================================================================',
    'echo.',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$code = ((Get-Content -LiteralPath \'%~f0\' -Raw) -split \'#__PS_BRIDGE_START__\', 2)[1]; Invoke-Expression $code"',
    'echo.',
    'echo Bridge stopped. Press any key to close.',
    'pause',
    'exit /b',
    '#__PS_BRIDGE_START__',
    '$ErrorActionPreference = "Continue"',
    `[string]$ServerUrl = "${serverUrl}"`,
    `[string]$PairingToken = "${pairingToken}"`,
    `[string]$DefaultIp = "${ipAddress}"`,
    `[int]$DefaultPort = ${port}`,
    `[string]$DefaultPrinterName = "${printerName}"`,
    '',
    'if (-not $PairingToken) {',
    '  $PairingToken = (Read-Host "Paste your Menu Plus Pairing Token (or press Enter for Local-only mode)").Trim()',
    '}',
    '',
    'Add-Type -TypeDefinition @"',
    'using System;',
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
    '"@',
    '',
    'function Get-TargetWindowsPrinter([string]$preferred) {',
    '  if ($preferred) {',
    '    $exact = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq $preferred -or $_.Name -like "*$preferred*" } | Select-Object -First 1',
    '    if ($exact) { return $exact.Name }',
    '  }',
    '  $def = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Where-Object { $_.Default -eq $true } | Select-Object -First 1',
    '  if ($def) { return $def.Name }',
    '  $first = Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Select-Object -First 1',
    '  if ($first) { return $first.Name }',
    '  return ""',
    '}',
    '',
    'function Send-EscPosPayload([byte[]]$rawBytes, [string]$ip, [int]$port, [string]$printerLabel) {',
    '  if (-not $ip) { $ip = $DefaultIp }',
    '  if (-not $port -or $port -lt 1) { $port = $DefaultPort }',
    '  if (-not $port -or $port -lt 1) { $port = 9100 }',
    '  if ($ip) {',
    '    $client = New-Object System.Net.Sockets.TcpClient',
    '    $iar = $client.BeginConnect($ip, $port, $null, $null)',
    '    if (-not $iar.AsyncWaitHandle.WaitOne(4000, $false)) { $client.Close(); throw "TCP timeout connecting to ${ip}:${port}" }',
    '    $client.EndConnect($iar)',
    '    $stream = $client.GetStream()',
    '    $stream.Write($rawBytes, 0, $rawBytes.Length)',
    '    $stream.Flush(); $stream.Close(); $client.Close()',
    '    return "TCP ${ip}:${port}"',
    '  }',
    '  $winPrinter = Get-TargetWindowsPrinter $printerLabel',
    '  if (-not $winPrinter) { throw "No Windows USB printer installed and no LAN IP specified." }',
    '  $sent = [RawPrinterHelper]::SendBytes($winPrinter, $rawBytes)',
    '  if (-not $sent) { throw "Windows Spooler rejected raw job for $winPrinter" }',
    '  return "USB Spooler ($winPrinter)"',
    '}',
    '',
    '$listener = New-Object System.Net.HttpListener',
    '$listener.Prefixes.Add("http://127.0.0.1:9191/")',
    '$listener.Prefixes.Add("http://localhost:9191/")',
    '$listener.Start()',
    'Write-Host "[OK] Local Bridge listening on http://127.0.0.1:9191" -ForegroundColor Green',
    'if ($PairingToken -and $ServerUrl) {',
    '  Write-Host "[OK] Cloud Poller connected -> $ServerUrl (Token: $PairingToken)" -ForegroundColor Cyan',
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
    '        $b = [System.Text.Encoding]::UTF8.GetBytes("{""ok"":true,""platform"":""Windows Cloud+LAN Bridge"",""version"":""2.0""}")',
    '        $res.ContentType = "application/json"; $res.OutputStream.Write($b, 0, $b.Length); $res.Close(); continue',
    '      }',
    '      if ($req.Url.AbsolutePath -eq "/print" -and $req.HttpMethod -eq "POST") {',
    '        try {',
    '          $sr = New-Object System.IO.StreamReader($req.InputStream)',
    '          $body = $sr.ReadToEnd() | ConvertFrom-Json',
    '          $raw = [Convert]::FromBase64String([string]$body.escposBase64)',
    '          $targetDesc = Send-EscPosPayload $raw ([string]$body.ipAddress) ([int]$body.port) ([string]$body.printerName)',
    '          Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] LOCAL PRINT (" + $raw.Length + " bytes) -> " + $targetDesc) -ForegroundColor Green',
    '          $okB = [System.Text.Encoding]::UTF8.GetBytes("{""ok"":true}")',
    '          $res.ContentType = "application/json"; $res.OutputStream.Write($okB, 0, $okB.Length)',
    '        } catch {',
    '          $res.StatusCode = 500',
    '          $msg = ($_ | Out-String).Trim().Replace("""", "\""")',
    '          $errB = [System.Text.Encoding]::UTF8.GetBytes("{""ok"":false,""error"":""Printer unreachable""}")',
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
    '      $pollRes = Invoke-RestMethod -Uri ("$ServerUrl/api/printers/bridge/poll?token=" + [Uri]::EscapeDataString($PairingToken)) -Method Get -TimeoutSec 5',
    '      if ($pollRes -and $pollRes.jobs) {',
    '        foreach ($job in $pollRes.jobs) {',
    '          try {',
    '            [byte[]]$bytes = if ($job.escposBase64) { [Convert]::FromBase64String([string]$job.escposBase64) } else { [System.Text.Encoding]::UTF8.GetBytes([string]$job.receiptText + "`n`n`n") }',
    '            $desc = Send-EscPosPayload $bytes ([string]$job.ipAddress) ([int]$job.port) ([string]$job.printerName)',
    '            Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] CLOUD JOB #" + $job.orderNumber + " -> " + $desc) -ForegroundColor Cyan',
    '            $ackBody = @{ token = $PairingToken; jobId = $job.id } | ConvertTo-Json -Compress',
    '            Invoke-RestMethod -Uri "$ServerUrl/api/printers/bridge/ack" -Method Post -ContentType "application/json" -Body $ackBody -TimeoutSec 5 | Out-Null',
    '          } catch {',
    '            Write-Host ("[" + (Get-Date -Format "HH:mm:ss") + "] CLOUD JOB FAILED #" + $job.orderNumber + ": " + $_) -ForegroundColor Red',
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

def dispatch_raw(raw: bytes, ip: str, port: int, printer: str) -> str:
    target_ip = (ip or DEFAULT_IP or "").strip()
    target_port = int(port or DEFAULT_PORT or 9100)
    if target_ip:
        with socket.create_connection((target_ip, target_port), timeout=4) as sock:
            sock.sendall(raw)
        return f"TCP {target_ip}:{target_port}"
    target_printer = (printer or DEFAULT_PRINTER or "").strip()
    cmd = ["lp", "-o", "raw"] + (["-d", target_printer] if target_printer else [])
    subprocess.run(cmd, input=raw, check=True)
    return f"CUPS ({target_printer or 'default'})"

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
            body = json.dumps({"ok": True, "platform": f"{sys.platform} Cloud+LAN", "version": "2.0"}).encode()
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
                int(data.get("port") or 0),
                data.get("printerName") or "",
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
                        int(job.get("port") or 0),
                        job.get("printerName") or "",
                    )
                    print(f"[CLOUD JOB] #{job.get('orderNumber')} -> {desc}", flush=True)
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

  if (cfg.registered && (cfg.connectionType === 'network' || cfg.connectionType === 'bridge')) {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, cfg, categories);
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
            printerId: cfg.id || 'prt_1',
            printerName: cfg.printerName || 'Menu Plus Print Bridge',
            ipAddress: cfg.ipAddress,
            port: cfg.port || 9100,
            paperWidth: cfg.paperWidth,
            copies: cfg.copies || 1,
            orderId: order.id,
            orderNumber: order.orderNumber,
            receiptText: buildPlainReceiptText(order, restaurant, lang, cfg, categories),
            escposBase64,
          });
          return {
            method: 'bridge',
            target: cfg.ipAddress
              ? `Cloud Queue → ${cfg.ipAddress}:${cfg.port || 9100}`
              : 'Cloud Print Bridge Queue',
          };
        }
        if (cfg.connectionType === 'bridge' || !cfg.ipAddress || !authToken) {
          throw bridgeErr;
        }
      }
    }

    if (cfg.ipAddress && authToken) {
      try {
        await printNetworkEscPos(authToken, {
          ipAddress: cfg.ipAddress,
          port: cfg.port || 9100,
          escposBase64,
        });
        return { method: 'network', target: `${cfg.ipAddress}:${cfg.port || 9100}` };
      } catch (tcpErr) {
        if (restaurant.id) {
          await queueCloudPrintJob(authToken, {
            restaurantId: restaurant.id,
            printerId: cfg.id || 'prt_1',
            printerName: cfg.printerName || 'LAN POS Printer',
            ipAddress: cfg.ipAddress,
            port: cfg.port || 9100,
            paperWidth: cfg.paperWidth,
            copies: cfg.copies || 1,
            orderId: order.id,
            orderNumber: order.orderNumber,
            receiptText: buildPlainReceiptText(order, restaurant, lang, cfg, categories),
            escposBase64,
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

  if (cfg.registered && cfg.connectionType === 'usb') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, cfg, categories);
    await sendBytesOverWebUsb(bytes, cfg);
    return { method: 'usb', target: cfg.printerName || 'USB POS' };
  }

  if (cfg.registered && cfg.connectionType === 'serial') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, cfg, categories);
    await sendBytesOverSerial(bytes, cfg);
    return { method: 'serial', target: cfg.printerName || 'Serial POS' };
  }

  await printViaSystemThermalFrame(order, restaurant, lang, cfg, categories);
  return { method: 'system', target: cfg.printerName || 'System Print' };
}

export async function printOrderAcrossPrinters(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'id' | 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig' | 'printers'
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
  for (const cfg of targets) {
    const scopedOrder = filterOrderForPrinter(order, cfg, menuItems);
    if (!scopedOrder) continue;
    const res = await printOrderToRegisteredPrinter(scopedOrder, restaurant, lang, cfg, authToken, categories);
    printedCount += 1;
    logs.push({
      printerName: cfg.printerName || (cfg.isPrimary ? 'طابعة الكاشير' : 'طابعة القسم'),
      method: res.method,
      target: res.target,
    });
  }
  return { printedCount, logs };
}
