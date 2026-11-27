import type {
  CustomerOrder,
  Language,
  PrinterConfig,
  Restaurant,
} from '../types';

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
function buildEscPosReceiptBytes(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'printerConfig'>,
  lang: Language,
  cfg: PrinterConfig
): Uint8Array {
  const isAr = lang === 'ar';
  const paper58 = cfg.paperWidth === '58mm';
  const pxWidth = paper58 ? 384 : 576; // 203 DPI standard thermal width (must be multiple of 8)
  const pad = paper58 ? 10 : 16;
  const scale = paper58 ? 0.72 : 1;
  const estHeight = Math.round(
    (460 + order.items.length * 56 + (order.fulfillmentType === 'delivery' ? 85 : 15) +
      (cfg.headerNote ? 36 : 0) + (cfg.footerNote ? 36 : 0)) * scale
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

  let y = Math.round(34 * scale);
  ctx.textAlign = 'center';
  ctx.font = fb(28);
  ctx.fillText(isAr ? restaurant.name : restaurant.nameEn, pxWidth / 2, y);
  y += Math.round(26 * scale);

  if (cfg.headerNote) {
    ctx.font = f(17);
    for (const ln of wrapTextLines(ctx, cfg.headerNote, pxWidth - pad * 2)) {
      ctx.fillText(ln, pxWidth / 2, y);
      y += Math.round(22 * scale);
    }
  }

  const phone = restaurant.whatsappNumber || restaurant.phone;
  if (phone) {
    ctx.font = fm(16);
    ctx.fillText(phone, pxWidth / 2, y);
    y += Math.round(22 * scale);
  }

  if (restaurant.address) {
    ctx.font = f(15);
    ctx.fillText(restaurant.address, pxWidth / 2, y);
    y += Math.round(22 * scale);
  }

  ctx.font = fb(21);
  ctx.fillText(isAr ? `فاتورة طلب #${order.orderNumber}` : `ORDER #${order.orderNumber}`, pxWidth / 2, y);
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
  pair(isAr ? 'الهاتف:' : 'PHONE:', order.customerPhone);

  if (order.fulfillmentType === 'delivery') {
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.font = f(16);
    const addr = `${isAr ? 'العنوان:' : 'Addr:'} ${order.deliveryLocation || ''} - ${order.buildingName || ''}`;
    for (const ln of wrapTextLines(ctx, addr, pxWidth - pad * 2)) {
      ctx.fillText(ln, startX, y);
      y += Math.round(22 * scale);
    }
    if (order.deliveryLat !== undefined && order.deliveryLng !== undefined) {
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
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'الإجمالي' : 'TOTAL', endX, y);
  y += Math.round(24 * scale);

  for (const line of order.items) {
    ctx.font = fb(18);
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(`${line.quantity} × ${isAr ? line.name : line.nameEn}`, startX, y);
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(`${order.currency}${line.lineTotal.toFixed(2)}`, endX, y);
    y += Math.round(24 * scale);

    ctx.font = f(14);
    ctx.textAlign = isAr ? 'right' : 'left';
    const unitInfo = `${order.currency}${line.finalUnitPrice.toFixed(2)}${
      line.discountPercent > 0 ? ` (-${line.discountPercent}%)` : ''
    }`;
    ctx.fillText(unitInfo, startX, y);
    y += Math.round(22 * scale);
  }

  divider();

  pair(isAr ? 'المجموع الفرعي:' : 'Subtotal:', `${order.currency}${order.subtotal.toFixed(2)}`);
  if (order.totalDiscount > 0) {
    pair(isAr ? 'الخصم:' : 'Discount:', `-${order.currency}${order.totalDiscount.toFixed(2)}`);
  }
  pair(isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:', `${order.currency}${order.grandTotal.toFixed(2)}`, true);

  y += Math.round(10 * scale);
  ctx.textAlign = 'center';
  ctx.font = fb(16);
  ctx.fillText(
    cfg.footerNote || (isAr ? 'شكراً لزيارتكم — بالهناء والعافية' : 'Thank you for your order'),
    pxWidth / 2,
    y
  );
  y += Math.round(26 * scale);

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

export async function pairUsbThermalPrinter(): Promise<{
  printerName: string;
  vendorId: number;
  productId: number;
}> {
  const usb = (navigator as unknown as { usb?: NavigatorUsbLike }).usb;
  if (!usb) {
    throw new Error('متصفحك لا يدعم ربط USB المباشر. استخدم Chrome أو Edge، أو اختر "طابعة النظام".');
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
    throw new Error('متصفحك لا يدعم ربط Serial/Bluetooth المباشر. استخدم Chrome أو Edge، أو اختر "طابعة النظام".');
  }
  const port = await serial.requestPort();
  cachedSerialPort = port;
  return {
    printerName: 'طابعة تسلسلية / بلوتوث POS',
  };
}

async function sendBytesOverWebUsb(bytes: Uint8Array, cfg: PrinterConfig): Promise<void> {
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

async function sendBytesOverSerial(bytes: Uint8Array, cfg: PrinterConfig): Promise<void> {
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

/**
 * Isolated hidden-iframe thermal roll paper print (works cleanly inside embedded iframes,
 * supports 80mm and 58mm roll printers installed on Windows/Mac/Android/iPad, zero UI bleed).
 */
export function printViaSystemThermalFrame(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'>,
  lang: Language,
  cfg?: PrinterConfig
): Promise<void> {
  const isAr = lang === 'ar';
  const paper = cfg?.paperWidth === '58mm' ? '58mm' : '80mm';
  const copies = Math.max(1, Math.min(5, cfg?.copies || 1));
  const created = new Date(order.createdAt);

  const typeLabel =
    order.fulfillmentType === 'delivery'
      ? isAr ? 'توصيل للموقع' : 'DELIVERY'
      : order.fulfillmentType === 'pickup'
      ? isAr ? 'استلام من المطعم' : 'PICKUP'
      : isAr ? `طاولة (${order.tableNumber || '01'})` : `TABLE ${order.tableNumber || '01'}`;

  const singleSheetHtml = `
    <div class="sheet">
      <div class="center pb">
        <div class="title">${escapeHtml(isAr ? restaurant.name : restaurant.nameEn)}</div>
        ${cfg?.headerNote ? `<div class="sub">${escapeHtml(cfg.headerNote)}</div>` : ''}
        ${restaurant.whatsappNumber || restaurant.phone ? `<div class="mono">${escapeHtml(restaurant.whatsappNumber || restaurant.phone)}</div>` : ''}
        ${restaurant.address ? `<div class="sub">${escapeHtml(restaurant.address)}</div>` : ''}
        <div class="order-no">${escapeHtml(isAr ? `طلب رقم #${order.orderNumber}` : `ORDER #${order.orderNumber}`)}</div>
        <div class="date">${escapeHtml(created.toLocaleDateString())} · ${escapeHtml(created.toLocaleTimeString())}</div>
      </div>

      <div class="section">
        <div class="row bold"><span>${isAr ? 'نوع الطلب:' : 'TYPE:'}</span><span>${escapeHtml(typeLabel)}</span></div>
        <div class="row"><span>${isAr ? 'العميل:' : 'CUSTOMER:'}</span><span>${escapeHtml(order.customerName)}</span></div>
        <div class="row"><span>${isAr ? 'الهاتف:' : 'PHONE:'}</span><span dir="ltr">${escapeHtml(order.customerPhone)}</span></div>
        ${
          order.fulfillmentType === 'delivery'
            ? `<div class="note"><strong>${isAr ? 'التوصيل:' : 'Delivery:'}</strong> ${escapeHtml(order.deliveryLocation || '')} — ${escapeHtml(order.buildingName || '')}${
                order.deliveryLat !== undefined && order.deliveryLng !== undefined
                  ? `<br/><span class="mono">GPS: ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}</span>`
                  : ''
              }</div>`
            : ''
        }
        ${order.deliveryNotes ? `<div class="note">${isAr ? 'ملاحظات:' : 'Notes:'} ${escapeHtml(order.deliveryNotes)}</div>` : ''}
      </div>

      <div class="section">
        <div class="row head"><span>${isAr ? 'الصنف × الكمية' : 'ITEM x QTY'}</span><span>${isAr ? 'المجموع' : 'TOTAL'}</span></div>
        ${order.items
          .map(
            (it) => `
          <div class="item">
            <div class="row bold">
              <span>${it.quantity} × ${escapeHtml(isAr ? it.name : it.nameEn)}</span>
              <span>${escapeHtml(order.currency)}${it.lineTotal.toFixed(2)}</span>
            </div>
            <div class="unit">${escapeHtml(order.currency)}${it.finalUnitPrice.toFixed(2)}${
              it.discountPercent > 0 ? ` (-${it.discountPercent}%)` : ''
            }</div>
          </div>`
          )
          .join('')}
      </div>

      <div class="section">
        <div class="row"><span>${isAr ? 'المجموع الفرعي:' : 'Subtotal:'}</span><span>${escapeHtml(order.currency)}${order.subtotal.toFixed(2)}</span></div>
        ${
          order.totalDiscount > 0
            ? `<div class="row"><span>${isAr ? 'الخصم:' : 'Discount:'}</span><span>-${escapeHtml(order.currency)}${order.totalDiscount.toFixed(2)}</span></div>`
            : ''
        }
        <div class="row grand"><span>${isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:'}</span><span>${escapeHtml(order.currency)}${order.grandTotal.toFixed(2)}</span></div>
      </div>

      <div class="center foot">
        <div class="bars">|||| || ||| |||| ||| ||||</div>
        <div>${escapeHtml(order.orderNumber)}</div>
        <div class="thanks">${escapeHtml(cfg?.footerNote || (isAr ? 'شكراً لزيارتكم — Menu Plus' : 'Thank you — Menu Plus'))}</div>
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
      // Fallback in case doc.close() does not trigger onload in embedded iframe
      setTimeout(triggerPrint, 250);
    } else {
      window.print();
      cleanup();
      resolve();
    }
  });
}

/**
 * Unified printer dispatch: uses registered USB / Serial ESC-POS hardware if configured,
 * or falls back cleanly to the isolated 80mm / 58mm thermal system print frame.
 */
export async function printOrderToRegisteredPrinter(
  order: CustomerOrder,
  restaurant: Pick<
    Restaurant,
    'name' | 'nameEn' | 'phone' | 'whatsappNumber' | 'address' | 'logoUrl' | 'printerConfig'
  >,
  lang: Language
): Promise<{ method: 'usb' | 'serial' | 'system' }> {
  const cfg: PrinterConfig = restaurant.printerConfig || {
    registered: false,
    printerName: '',
    connectionType: 'system',
    paperWidth: '80mm',
    autoPrintNewOrders: false,
    autoCut: true,
    copies: 1,
  };

  if (cfg.registered && cfg.connectionType === 'usb') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, cfg);
    await sendBytesOverWebUsb(bytes, cfg);
    return { method: 'usb' };
  }

  if (cfg.registered && cfg.connectionType === 'serial') {
    const bytes = buildEscPosReceiptBytes(order, restaurant, lang, cfg);
    await sendBytesOverSerial(bytes, cfg);
    return { method: 'serial' };
  }

  await printViaSystemThermalFrame(order, restaurant, lang, cfg);
  return { method: 'system' };
}
