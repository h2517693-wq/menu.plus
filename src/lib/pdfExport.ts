import type {
  AdminOverviewResponse,
  CustomerOrder,
  Language,
  MenuCategory,
  PaymentRecord,
  Restaurant,
  TableReservation,
} from '../types';

/**
 * Minimal pure-TypeScript PDF 1.4 writer wrapping a JPEG canvas stream.
 * Renders Arabic RTL glyphs with 100% native browser shaping (zero broken glyphs).
 */
function buildPdfFromJpegDataUrl(jpegDataUrl: string, pxWidth: number, pxHeight: number): Blob {
  const base64 = jpegDataUrl.split(',')[1] || '';
  const binStr = atob(base64);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    imgBytes[i] = binStr.charCodeAt(i);
  }

  // Convert pixels to PDF points (72 pt/in at ~120 DPI scale)
  const ptW = Math.round((pxWidth * 72) / 120);
  const ptH = Math.round((pxHeight * 72) / 120);

  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  offsets.push(byteLen); // obj 1
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(byteLen); // obj 2
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(byteLen); // obj 3
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(byteLen); // obj 4 (Image XObject)
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxWidth} /Height ${pxHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(byteLen); // obj 5
  pushStr(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  const xrefOffset = byteLen;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i += 1) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const merged = new Uint8Array(byteLen);
  let cursor = 0;
  for (const p of parts) {
    merged.set(p, cursor);
    cursor += p.length;
  }
  return new Blob([merged], { type: 'application/pdf' });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function loadReceiptLogoImage(url?: string): Promise<HTMLImageElement | null> {
  const clean = (url || '').trim();
  if (!clean) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(clean)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 2200);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = clean;
  });
}

function renderOrderReceiptCanvas(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber' | 'logoUrl'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen'; logoImg?: HTMLImageElement | null }
): HTMLCanvasElement {
  const isAr = lang === 'ar';
  const isCancelled = order.status === 'cancelled';
  const cfg = restaurant.printerConfig;
  const isKitchenTicket =
    opts?.ticketMode === 'kitchen' ||
    (opts?.ticketMode !== 'customer' && (cfg?.ticketMode === 'kitchen' || cfg?.showItemPrices === false));
  const showRestPhone = !isKitchenTicket && cfg?.showRestaurantPhone !== false;
  const showCustPhone = !isKitchenTicket && cfg?.showCustomerPhone !== false;
  const showPrices = !isKitchenTicket && cfg?.showItemPrices !== false;
  const showHeader = cfg?.showHeaderNote !== false && Boolean(cfg?.headerNote?.trim());
  const showFooter = !isKitchenTicket && cfg?.showFooterNote !== false;
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';
  const footerText = cfg?.footerNote?.trim()
    ? cfg.footerNote.trim()
    : isAr
    ? 'شكراً لطلبكم — منصة Menu Plus'
    : 'Thank you — Menu Plus';

  const catMap = new Map<string, MenuCategory>();
  for (const c of opts?.categories || []) catMap.set(c.id, c);
  const deptBuckets = new Map<string, { name: string; items: CustomerOrder['items'] }>();
  if (isKitchenTicket) {
    for (const line of order.items) {
      const cat = line.categoryId ? catMap.get(line.categoryId) : undefined;
      const key = cat?.id || '_other';
      const label = cat ? (isAr ? cat.name : cat.nameEn || cat.name) : isAr ? 'أصناف عامة' : 'General Kitchen';
      if (!deptBuckets.has(key)) deptBuckets.set(key, { name: label, items: [] });
      deptBuckets.get(key)!.items.push(line);
    }
  }

  const width = 640;
  const pad = 36;
  const lineH = 28;
  const estimatedHeight =
    620 +
    (opts?.logoImg ? 90 : 0) +
    order.items.length * 64 +
    deptBuckets.size * 44 +
    (order.fulfillmentType === 'delivery' ? 115 : 20) +
    (isCancelled ? 120 : 0);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(700, estimatedHeight);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top accent bar (red when cancelled)
  ctx.fillStyle = isCancelled ? '#B91C1C' : '#0B4F3C';
  ctx.fillRect(0, 0, width, 16);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  const startX = isAr ? width - pad : pad;
  const endX = isAr ? pad : width - pad;

  let y = 56;
  if (isCancelled) {
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(pad, y - 28, width - pad * 2, order.cancelledByName ? 60 : 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px Cairo, sans-serif';
    ctx.fillText(isAr ? '*** طلب ملغى · ORDER CANCELLED ***' : '*** ORDER CANCELLED ***', width / 2, y - 2);
    if (order.cancelledByName) {
      ctx.font = 'bold 14px Cairo, sans-serif';
      ctx.fillText(
        isAr
          ? `ألغي بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
          : `Cancelled by ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`,
        width / 2,
        y + 22
      );
      y += 62;
    } else {
      y += 42;
    }
  }

  if (!isKitchenTicket && cfg?.showRestaurantLogo !== false && opts?.logoImg) {
    const r = 34;
    const cx = width / 2;
    const cy = y + 12;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(opts.logoImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    y += 72;
  }

  ctx.fillStyle = '#111827';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px Cairo, sans-serif';
  ctx.fillText(isAr ? restaurant.name : restaurant.nameEn, width / 2, y);
  y += 32;

  if (isKitchenTicket) {
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 16px Cairo, sans-serif';
    ctx.fillText(isAr ? 'تذكرة تحضير الأقسام (سادة بدون أسعار)' : 'DEPARTMENT KITCHEN TICKET (PLAIN)', width / 2, y);
    y += 26;
  }

  if (taxNum) {
    ctx.fillStyle = '#374151';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`${isAr ? 'الرقم الضريبي TRN:' : 'TRN:'} ${taxNum}`, width / 2, y);
    y += 24;
  }

  if (showHeader && cfg?.headerNote) {
    ctx.fillStyle = '#374151';
    ctx.font = 'bold 15px Cairo, sans-serif';
    ctx.fillText(cfg.headerNote.trim(), width / 2, y);
    y += 24;
  }

  if (showRestPhone && restaurant.phone) {
    ctx.fillStyle = '#4B5563';
    ctx.font = '16px monospace';
    ctx.fillText(restaurant.phone, width / 2, y);
    y += 26;
  }

  ctx.fillStyle = isCancelled ? '#B91C1C' : '#0B4F3C';
  ctx.font = 'bold 20px Cairo, sans-serif';
  ctx.fillText(
    isCancelled
      ? isAr
        ? `إيصال طلب ملغى #${order.orderNumber}`
        : `CANCELLED ORDER #${order.orderNumber}`
      : isKitchenTicket
      ? isAr
        ? `تذكرة تحضير #${order.orderNumber}`
        : `KITCHEN SLIP #${order.orderNumber}`
      : isAr
      ? `إيصال طلب مؤكد #${order.orderNumber}`
      : `CONFIRMED ORDER #${order.orderNumber}`,
    width / 2,
    y
  );
  y += 24;

  ctx.fillStyle = '#6B7280';
  ctx.font = '14px monospace';
  const dt = new Date(order.createdAt);
  ctx.fillText(`${dt.toLocaleDateString()} · ${dt.toLocaleTimeString()}`, width / 2, y);
  y += 26;

  const drawDivider = () => {
    ctx.strokeStyle = '#D1D5DB';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 26;
  };

  drawDivider();

  const drawPair = (label: string, val: string, bold = false) => {
    ctx.fillStyle = '#111827';
    ctx.font = `${bold ? 'bold ' : ''}17px Cairo, sans-serif`;
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(label, startX, y);
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(val, endX, y);
    y += lineH;
  };

  const typeLabel =
    order.fulfillmentType === 'delivery'
      ? isAr ? 'توصيل للموقع' : 'Delivery'
      : order.fulfillmentType === 'pickup'
      ? isAr ? 'استلام من المطعم' : 'Pickup'
      : isAr ? `على الطاولة (${order.tableNumber || '01'})` : `Table ${order.tableNumber || '01'}`;

  drawPair(isAr ? 'نوع الطلب:' : 'Type:', typeLabel, true);
  drawPair(isAr ? 'العميل:' : 'Customer:', order.customerName);
  if (showCustPhone) {
    drawPair(isAr ? 'الهاتف:' : 'Phone:', order.customerPhone);
  }
  if (!isKitchenTicket) {
    const payTxt =
      order.paymentMethod === 'card_pos'
        ? isAr ? 'بطاقة بنكية (جهاز POS)' : 'Bank Card (POS)'
        : isAr ? 'دفع كاش عند الاستلام' : 'Cash';
    drawPair(isAr ? 'الدفع:' : 'Payment:', payTxt);
  }

  if (order.fulfillmentType === 'delivery') {
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillStyle = '#374151';
    ctx.font = '15px Cairo, sans-serif';
    const addrParts = [order.deliveryLocation || '', order.buildingName || ''];
    if (order.floorNumber) addrParts.push(`${isAr ? 'طابق' : 'Floor'} ${order.floorNumber}`);
    if (order.apartmentNumber) addrParts.push(`${isAr ? 'شقة' : 'Apt'} ${order.apartmentNumber}`);
    const addr = `${isAr ? 'الموقع:' : 'Location:'} ${addrParts.filter(Boolean).join(' — ')}`;
    for (const ln of wrapTextLines(ctx, addr, width - pad * 2)) {
      ctx.fillText(ln, startX, y);
      y += 22;
    }
    if (!isKitchenTicket && order.deliveryLat !== undefined && order.deliveryLng !== undefined) {
      ctx.fillStyle = '#0B4F3C';
      ctx.font = '13px monospace';
      ctx.fillText(`GPS: ${order.deliveryLat.toFixed(5)}, ${order.deliveryLng.toFixed(5)}`, startX, y);
      y += 20;
    }
  }

  y += 6;
  drawDivider();

  ctx.fillStyle = '#6B7280';
  ctx.font = 'bold 14px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'الصنف × الكمية' : 'ITEM x QTY', startX, y);
  if (showPrices) {
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(isAr ? 'المجموع' : 'TOTAL', endX, y);
  }
  y += 26;

  if (isKitchenTicket) {
    for (const grp of deptBuckets.values()) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(pad, y - 20, width - pad * 2, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 15px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${isAr ? 'القسم:' : 'DEPT:'} ${grp.name}`, width / 2, y);
      y += 32;
      for (const line of grp.items) {
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 19px Cairo, sans-serif';
        ctx.textAlign = isAr ? 'right' : 'left';
        ctx.fillText(`${line.quantity} × ${isAr ? line.name : line.nameEn}`, startX, y);
        y += 30;
      }
      y += 6;
    }
  } else {
    for (const line of order.items) {
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 17px Cairo, sans-serif';
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillText(`${line.quantity} × ${isAr ? line.name : line.nameEn}`, startX, y);
      if (showPrices) {
        ctx.textAlign = isAr ? 'left' : 'right';
        ctx.fillText(`${order.currency}${line.lineTotal.toFixed(2)}`, endX, y);
      }
      y += 24;

      if (showPrices) {
        ctx.fillStyle = '#6B7280';
        ctx.font = '13px Cairo, sans-serif';
        ctx.textAlign = isAr ? 'right' : 'left';
        const unitTxt = `${isAr ? 'سعر الوحدة:' : 'Unit:'} ${order.currency}${line.finalUnitPrice.toFixed(2)}${
          line.discountPercent > 0 ? ` (-${line.discountPercent}%)` : ''
        }`;
        ctx.fillText(unitTxt, startX, y);
        y += 24;
      }
    }
  }

  drawDivider();

  if (showPrices) {
    drawPair(isAr ? 'المجموع قبل الخصم:' : 'Subtotal:', `${order.currency}${order.subtotal.toFixed(2)}`);
    if (order.totalDiscount > 0) {
      drawPair(isAr ? 'إجمالي الخصم:' : 'Discount:', `-${order.currency}${order.totalDiscount.toFixed(2)}`);
    }
    if (order.fulfillmentType === 'delivery') {
      drawPair(
        isAr ? 'رسوم التوصيل:' : 'Delivery Fee:',
        order.deliveryFee > 0
          ? `${order.currency}${order.deliveryFee.toFixed(2)}`
          : isAr
          ? 'توصيل مجاني'
          : 'Free Delivery'
      );
    }
    y += 4;
    ctx.fillStyle = isCancelled ? '#B91C1C' : '#0B4F3C';
    ctx.font = 'bold 22px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(isAr ? 'الإجمالي المستحق:' : 'GRAND TOTAL:', startX, y);
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(`${order.currency}${order.grandTotal.toFixed(2)}`, endX, y);
    y += 46;
  }

  if (showFooter && footerText) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B5563';
    ctx.font = '14px Cairo, sans-serif';
    ctx.fillText(footerText, width / 2, y);
    y += 26;
  }

  if (isCancelled) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 16px Cairo, sans-serif';
    ctx.fillText(isAr ? '*** هذا الطلب ملغى نهائياً ***' : '*** ORDER PERMANENTLY CANCELLED ***', width / 2, y);
    if (order.cancelledByName) {
      y += 22;
      ctx.font = 'bold 14px Cairo, sans-serif';
      ctx.fillText(
        isAr
          ? `بمعرفة ${order.cancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'}: ${order.cancelledByName}`
          : `Authorized by ${order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'}: ${order.cancelledByName}`,
        width / 2,
        y
      );
    }
  }

  return canvas;
}

export async function downloadOrderReceiptPdf(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber' | 'logoUrl'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen' }
): Promise<void> {
  const wantsLogo = opts?.ticketMode !== 'kitchen' && restaurant.printerConfig?.showRestaurantLogo !== false;
  const logoImg = wantsLogo ? await loadReceiptLogoImage(restaurant.logoUrl) : null;
  const canvas = renderOrderReceiptCanvas(order, restaurant, lang, { ...opts, logoImg });
  const jpeg = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = buildPdfFromJpegDataUrl(jpeg, canvas.width, canvas.height);
  triggerBlobDownload(pdf, `receipt-${order.orderNumber}.pdf`);
}

export async function downloadOrderReceiptPng(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber' | 'logoUrl'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen' }
): Promise<void> {
  const wantsLogo = opts?.ticketMode !== 'kitchen' && restaurant.printerConfig?.showRestaurantLogo !== false;
  const logoImg = wantsLogo ? await loadReceiptLogoImage(restaurant.logoUrl) : null;
  const canvas = renderOrderReceiptCanvas(order, restaurant, lang, { ...opts, logoImg });
  triggerDataUrlDownload(canvas.toDataURL('image/png'), `receipt-${order.orderNumber}.png`);
}

function renderReservationCanvas(
  res: TableReservation,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'>,
  lang: Language
): HTMLCanvasElement {
  const isAr = lang === 'ar';
  const width = 640;
  const height = 560;
  const pad = 40;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0B4F3C';
  ctx.fillRect(0, 0, width, 16);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  const startX = isAr ? width - pad : pad;
  const endX = isAr ? pad : width - pad;

  let y = 64;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px Cairo, sans-serif';
  ctx.fillText(isAr ? restaurant.name : restaurant.nameEn, width / 2, y);
  y += 38;

  ctx.fillStyle = '#0B4F3C';
  ctx.font = 'bold 22px Cairo, sans-serif';
  ctx.fillText(
    isAr ? `تم تأكيد حجز الطاولة #${res.reservationCode}` : `TABLE RESERVATION #${res.reservationCode}`,
    width / 2,
    y
  );
  y += 36;

  ctx.strokeStyle = '#D1D5DB';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 38;

  const rows: [string, string][] = [
    [isAr ? 'الاسم:' : 'Guest:', res.customerName],
    [isAr ? 'الهاتف:' : 'Phone:', res.customerPhone],
    [isAr ? 'رقم الطاولة:' : 'Table:', res.tableNumber],
    [isAr ? 'عدد الكراسي:' : 'Seats:', `${res.chairs}`],
    [isAr ? 'التاريخ:' : 'Date:', res.date],
    [isAr ? 'الوقت:' : 'Time:', res.time],
  ];
  if (res.notes) {
    rows.push([isAr ? 'ملاحظات:' : 'Notes:', res.notes]);
  }

  for (const [k, v] of rows) {
    ctx.fillStyle = '#374151';
    ctx.font = 'bold 18px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(k, startX, y);
    ctx.fillStyle = '#111827';
    ctx.font = '18px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(v, endX, y);
    y += 38;
  }

  y += 26;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B7280';
  ctx.font = '14px Cairo, sans-serif';
  ctx.fillText(isAr ? 'نتشرف باستقبالكم — Menu Plus' : 'We look forward to hosting you — Menu Plus', width / 2, y);

  return canvas;
}

export function downloadReservationPdf(
  res: TableReservation,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'>,
  lang: Language
): void {
  const canvas = renderReservationCanvas(res, restaurant, lang);
  const pdf = buildPdfFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.94), canvas.width, canvas.height);
  triggerBlobDownload(pdf, `reservation-${res.reservationCode}.pdf`);
}

export function downloadOrdersReportPdf(
  orders: CustomerOrder[],
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'currency'>,
  lang: Language,
  periodLabel?: string
): void {
  const isAr = lang === 'ar';
  const rows = orders.slice(0, 100);
  const width = 1000;
  const height = Math.max(540, 245 + rows.length * 42);
  const pad = 42;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0B4F3C';
  ctx.fillRect(0, 0, width, 16);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  let y = 60;
  ctx.textAlign = isAr ? 'right' : 'left';
  const startX = isAr ? width - pad : pad;

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 26px Cairo, sans-serif';
  ctx.fillText(
    isAr ? `سجل الطلبات والفواتير — ${restaurant.name}` : `Orders & Invoices — ${restaurant.nameEn}`,
    startX,
    y
  );
  y += 30;

  if (periodLabel) {
    ctx.fillStyle = '#4B5563';
    ctx.font = 'bold 15px Cairo, sans-serif';
    ctx.fillText(
      isAr ? `الفترة الزمنية المحددة: ${periodLabel}` : `Selected Period: ${periodLabel}`,
      startX,
      y
    );
    y += 28;
  }

  const netRev = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.grandTotal, 0);
  ctx.fillStyle = '#0B4F3C';
  ctx.font = 'bold 17px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `عدد الطلبات: ${orders.length}   |   صافي المبيعات: ${restaurant.currency}${netRev.toFixed(2)}`
      : `Orders: ${orders.length}   |   Net Sales: ${restaurant.currency}${netRev.toFixed(2)}`,
    startX,
    y
  );
  y += 36;

  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(pad, y - 24, width - pad * 2, 34);
  ctx.fillStyle = '#374151';
  ctx.font = 'bold 15px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'رقم الطلب · العميل · الهاتف' : 'Order · Customer · Phone', startX - 10, y);
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'النوع · الحالة · الإجمالي · التاريخ' : 'Type · Status · Total · Date', isAr ? pad + 10 : width - pad - 10, y);
  y += 34;

  for (const ord of rows) {
    const isCanc = ord.status === 'cancelled';
    ctx.fillStyle = isCanc ? '#991B1B' : '#111827';
    ctx.font = isCanc ? 'bold 15px Cairo, sans-serif' : '15px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'right' : 'left';
    const byTxt = isCanc && ord.cancelledByName ? ` · ${isAr ? 'ملغى بمعرفة:' : 'By:'} ${ord.cancelledByName}` : '';
    ctx.fillText(`#${ord.orderNumber} · ${ord.customerName} (${ord.customerPhone})${byTxt}`, startX - 10, y);

    ctx.textAlign = isAr ? 'left' : 'right';
    const dStr = new Date(ord.createdAt).toLocaleDateString();
    const statusDisp = isCanc ? (isAr ? 'ملغى نهائياً' : 'CANCELLED') : ord.status;
    ctx.fillText(
      `${ord.fulfillmentType} · ${statusDisp} · ${ord.currency}${ord.grandTotal.toFixed(2)} · ${dStr}`,
      isAr ? pad + 10 : width - pad - 10,
      y
    );
    y += 14;
    ctx.strokeStyle = '#E5E7EB';
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
    y += 28;
  }

  const pdf = buildPdfFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.94), width, height);
  triggerBlobDownload(pdf, `orders-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function downloadAdminReportPdf(overview: AdminOverviewResponse, lang: Language): void {
  const isAr = lang === 'ar';
  const subs = overview.subscribers.slice(0, 35);
  const width = 1040;
  const height = Math.max(540, 230 + subs.length * 42);
  const pad = 42;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0B4F3C';
  ctx.fillRect(0, 0, width, 16);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  const startX = isAr ? width - pad : pad;
  let y = 60;

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 26px Cairo, sans-serif';
  ctx.fillText(
    isAr ? 'تقرير المنصة: المشتركون وصافي الاشتراكات — Menu Plus' : 'Menu Plus Platform Subscribers & Revenue Report',
    startX,
    y
  );
  y += 34;

  ctx.fillStyle = '#0B4F3C';
  ctx.font = 'bold 17px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `صافي الاشتراكات: $${overview.summary.totalNetRevenue.toFixed(2)}   |   النشطون: ${overview.summary.activePaidCount}   |   التجربة: ${overview.summary.trialCount}   |   المنتهي: ${overview.summary.expiredCount}`
      : `Net Revenue: $${overview.summary.totalNetRevenue.toFixed(2)}   |   Active: ${overview.summary.activePaidCount}   |   Trial: ${overview.summary.trialCount}`,
    startX,
    y
  );
  y += 38;

  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(pad, y - 24, width - pad * 2, 34);
  ctx.fillStyle = '#374151';
  ctx.font = 'bold 15px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'المطعم · المالك · رقم الهاتف' : 'Restaurant · Owner · Phone', startX - 10, y);
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'الباقة · الحالة · المتبقي · المدفوع' : 'Plan · Status · Days · Paid', isAr ? pad + 10 : width - pad - 10, y);
  y += 34;

  for (const s of subs) {
    ctx.fillStyle = '#111827';
    ctx.font = '15px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(
      `${s.restaurantName} (${s.ownerName}) · ${s.whatsappNumber || s.phone || s.ownerEmail}`,
      startX - 10,
      y
    );
    ctx.textAlign = isAr ? 'left' : 'right';
    ctx.fillText(
      `${s.planId.toUpperCase()} · ${s.effectiveStatus} · ${s.daysRemaining}d · $${s.totalPaid.toFixed(2)}`,
      isAr ? pad + 10 : width - pad - 10,
      y
    );
    y += 14;
    ctx.strokeStyle = '#E5E7EB';
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
    y += 28;
  }

  const pdf = buildPdfFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.94), width, height);
  triggerBlobDownload(pdf, `menuplus-admin-report.pdf`);
}

export interface MonthPeriodMeta {
  monthKey: string;
  year: number;
  month: number;
  daysInMonth: number;
  startDateStr: string;
  endDateStr: string;
}

export function getMonthPeriodMeta(monthKey: string): MonthPeriodMeta {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Math.min(12, Math.max(1, Number(match[2]))) : now.getMonth() + 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  const normalizedKey = `${year}-${mm}`;
  return {
    monthKey: normalizedKey,
    year,
    month,
    daysInMonth,
    startDateStr: `${year}-${mm}-01`,
    endDateStr: `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

export interface AdminMonthlyStatementData {
  period: MonthPeriodMeta;
  monthPayments: AdminOverviewResponse['payments'];
  completedPayments: AdminOverviewResponse['payments'];
  grossBeforeDiscountUsd: number;
  totalDiscountsUsd: number;
  netTotalUsd: number;
  paypalNetUsd: number;
  uniqueSubscribersCount: number;
  subscriberSummaries: Array<{
    key: string;
    ownerName: string;
    restaurantName: string;
    ownerEmail: string;
    ownerPhone: string;
    transactionsCount: number;
    totalUsd: number;
    latestPlan: string;
  }>;
}

export function computeAdminMonthlyStatement(
  overview: AdminOverviewResponse,
  monthKey: string
): AdminMonthlyStatementData {
  const period = getMonthPeriodMeta(monthKey);
  const monthPayments = (overview.payments || [])
    .filter((p) => {
      const k = toLocalYearMonthKey(p.createdAt);
      if (k === period.monthKey) return true;
      return String(p.createdAt || '').slice(0, 7) === period.monthKey;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const completedPayments = monthPayments.filter((p) => p.status === 'completed');
  let grossBeforeDiscountUsd = 0;
  let netTotalUsd = 0;
  let paypalNetUsd = 0;

  const subMap = new Map<
    string,
    {
      key: string;
      ownerName: string;
      restaurantName: string;
      ownerEmail: string;
      ownerPhone: string;
      transactionsCount: number;
      totalUsd: number;
      latestPlan: string;
    }
  >();

  for (const p of completedPayments) {
    const net = Number(p.amount || 0);
    const gross =
      typeof p.originalAmount === 'number' && p.originalAmount >= net
        ? Number(p.originalAmount)
        : net;
    grossBeforeDiscountUsd += gross;
    netTotalUsd += net;
    if (p.provider === 'paypal') {
      paypalNetUsd += net;
    }
    const subKey = `${p.restaurantId || p.userId}`;
    const existing = subMap.get(subKey);
    const labelPlan = `${p.planId.toUpperCase()} (${p.billingCycle})`;
    if (!existing) {
      subMap.set(subKey, {
        key: subKey,
        ownerName: p.ownerName || p.restaurantName || 'مشترك',
        restaurantName: p.restaurantName || 'مطعم',
        ownerEmail: p.ownerEmail || '',
        ownerPhone: p.ownerPhone || '',
        transactionsCount: 1,
        totalUsd: Number(net.toFixed(2)),
        latestPlan: labelPlan,
      });
    } else {
      existing.transactionsCount += 1;
      existing.totalUsd = Number((existing.totalUsd + net).toFixed(2));
    }
  }

  grossBeforeDiscountUsd = Number(grossBeforeDiscountUsd.toFixed(2));
  netTotalUsd = Number(netTotalUsd.toFixed(2));
  paypalNetUsd = Number(paypalNetUsd.toFixed(2));
  const totalDiscountsUsd = Number(Math.max(0, grossBeforeDiscountUsd - netTotalUsd).toFixed(2));
  const subscriberSummaries = Array.from(subMap.values()).sort((a, b) => b.totalUsd - a.totalUsd);

  return {
    period,
    monthPayments,
    completedPayments,
    grossBeforeDiscountUsd,
    totalDiscountsUsd,
    netTotalUsd,
    paypalNetUsd,
    uniqueSubscribersCount: subscriberSummaries.length,
    subscriberSummaries,
  };
}

export function downloadAdminMonthlyReportPdf(
  overview: AdminOverviewResponse,
  monthKey: string,
  lang: Language
): void {
  const isAr = lang === 'ar';
  const stmt = computeAdminMonthlyStatement(overview, monthKey);
  const rows = stmt.completedPayments.slice(0, 45);
  const width = 1080;
  const height = Math.max(640, 330 + Math.max(1, rows.length) * 44);
  const pad = 42;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0B4F3C';
  ctx.fillRect(0, 0, width, 16);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  const startX = isAr ? width - pad : pad;
  const oppX = isAr ? pad : width - pad;
  let y = 60;

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 26px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `الكشف المالي الشهري لمنصة Menu Plus — شهر ${stmt.period.monthKey}`
      : `Menu Plus Monthly Platform Statement — ${stmt.period.monthKey}`,
    startX,
    y
  );
  y += 32;

  ctx.fillStyle = '#4B5563';
  ctx.font = 'bold 15px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `الفترة المحاسبية: من ${stmt.period.startDateStr} (اليوم 1) إلى ${stmt.period.endDateStr} (اليوم ${stmt.period.daysInMonth})`
      : `Period: ${stmt.period.startDateStr} (Day 1) to ${stmt.period.endDateStr} (Day ${stmt.period.daysInMonth})`,
    startX,
    y
  );
  y += 36;

  ctx.fillStyle = '#ECFDF5';
  ctx.fillRect(pad, y - 24, width - pad * 2, 46);
  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 16px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `صافي ربح PayPal الشهري: $${stmt.paypalNetUsd.toFixed(2)}   |   الإجمالي قبل الخصم: $${stmt.grossBeforeDiscountUsd.toFixed(2)}   |   الخصومات: -$${stmt.totalDiscountsUsd.toFixed(2)}   |   عدد المشتركين: ${stmt.uniqueSubscribersCount}   |   العمليات: ${stmt.completedPayments.length}`
      : `Monthly PayPal Net: $${stmt.paypalNetUsd.toFixed(2)}   |   Gross: $${stmt.grossBeforeDiscountUsd.toFixed(2)}   |   Subscribers: ${stmt.uniqueSubscribersCount}   |   Txns: ${stmt.completedPayments.length}`,
    startX - (isAr ? 12 : -12),
    y + 4
  );
  y += 50;

  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(pad, y - 24, width - pad * 2, 34);
  ctx.fillStyle = '#374151';
  ctx.font = 'bold 14px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(
    isAr ? 'المشترك · المطعم · الباقة · التاريخ' : 'Subscriber · Restaurant · Plan · Date',
    startX - (isAr ? 10 : -10),
    y
  );
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(
    isAr ? 'مرجع PayPal · الوسيلة · المبلغ الصافي' : 'PayPal Ref · Provider · Net USD',
    oppX + (isAr ? 10 : -10),
    y
  );
  y += 34;

  if (rows.length === 0) {
    ctx.fillStyle = '#6B7280';
    ctx.font = '15px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isAr
        ? `لا توجد دفعات اشتراك مسجلة خلال شهر ${stmt.period.monthKey}.`
        : `No completed subscription payments in ${stmt.period.monthKey}.`,
      width / 2,
      y + 20
    );
  } else {
    for (const p of rows) {
      const dt = new Date(p.createdAt);
      const dateStr = Number.isNaN(dt.getTime())
        ? p.createdAt.slice(0, 10)
        : dt.toISOString().slice(0, 10);
      ctx.fillStyle = '#111827';
      ctx.font = '14px Cairo, sans-serif';
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillText(
        `${p.ownerName || p.restaurantName} (${p.restaurantName}) · ${p.planId.toUpperCase()} (${p.billingCycle}) · ${dateStr}`,
        startX - (isAr ? 10 : -10),
        y
      );
      ctx.textAlign = isAr ? 'left' : 'right';
      ctx.fillText(
        `${p.paypalOrderId} · ${p.provider} · $${Number(p.amount || 0).toFixed(2)}`,
        oppX + (isAr ? 10 : -10),
        y
      );
      y += 14;
      ctx.strokeStyle = '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      y += 30;
    }
  }

  const pdf = buildPdfFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.94), width, height);
  triggerBlobDownload(pdf, `menuplus-monthly-statement-${stmt.period.monthKey}.pdf`);
}

export function downloadAdminMonthlyStatementCsv(
  overview: AdminOverviewResponse,
  monthKey: string,
  lang: Language
): void {
  const isAr = lang === 'ar';
  const stmt = computeAdminMonthlyStatement(overview, monthKey);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines: string[] = [
    [
      isAr ? 'الفترة المحاسبية' : 'Period',
      `${stmt.period.startDateStr} -> ${stmt.period.endDateStr}`,
      isAr ? 'صافي ربح PayPal ($)' : 'PayPal Net Profit ($)',
      stmt.paypalNetUsd.toFixed(2),
      isAr ? 'الإجمالي قبل الخصم ($)' : 'Gross Before Discounts ($)',
      stmt.grossBeforeDiscountUsd.toFixed(2),
      isAr ? 'عدد المشتركين الدافعين' : 'Unique Subscribers',
      stmt.uniqueSubscribersCount,
    ]
      .map(esc)
      .join(','),
    '',
    [
      isAr ? 'التاريخ' : 'Date',
      isAr ? 'اسم المشترك' : 'Subscriber Name',
      isAr ? 'المطعم' : 'Restaurant',
      isAr ? 'البريد الإلكتروني' : 'Email',
      isAr ? 'الهاتف / الواتساب' : 'Phone',
      isAr ? 'الباقة' : 'Plan',
      isAr ? 'الدورة' : 'Cycle',
      isAr ? 'وسيلة الدفع' : 'Provider',
      isAr ? 'مرجع PayPal' : 'PayPal Order ID',
      isAr ? 'كود الخصم' : 'Promo Code',
      isAr ? 'السعر الأصلي ($)' : 'Gross ($)',
      isAr ? 'الصافي ($)' : 'Net ($)',
    ]
      .map(esc)
      .join(','),
  ];

  for (const p of stmt.completedPayments) {
    const net = Number(p.amount || 0);
    const gross =
      typeof p.originalAmount === 'number' && p.originalAmount >= net
        ? Number(p.originalAmount)
        : net;
    lines.push(
      [
        p.createdAt.slice(0, 19).replace('T', ' '),
        p.ownerName || p.restaurantName,
        p.restaurantName,
        p.ownerEmail || '',
        p.ownerPhone || '',
        p.planId.toUpperCase(),
        p.billingCycle,
        p.provider,
        p.paypalOrderId,
        p.promoCode || '',
        gross.toFixed(2),
        net.toFixed(2),
      ]
        .map(esc)
        .join(',')
    );
  }

  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `menuplus-monthly-statement-${stmt.period.monthKey}.csv`);
}

export function toLocalYearMonthKey(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export interface MonthlyStatementInput {
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'currency'> &
    Partial<Pick<Restaurant, 'ownerName' | 'taxNumber'>>;
  monthKey: string; // YYYY-MM
  orders: CustomerOrder[];
  payments: PaymentRecord[];
  lang: Language;
}

export interface ComputedMonthlyStatement {
  monthKey: string;
  monthOrders: CustomerOrder[];
  validOrders: CustomerOrder[];
  cancelledOrders: CustomerOrder[];
  grossSales: number;
  totalDiscounts: number;
  totalDeliveryFees: number;
  netSales: number;
  cashSales: number;
  cardSales: number;
  cancelledTotal: number;
  monthPayments: PaymentRecord[];
  totalSubscriptionPaidUsd: number;
}

export function computeMonthlyStatementData(
  monthKey: string,
  orders: CustomerOrder[],
  payments: PaymentRecord[]
): ComputedMonthlyStatement {
  const monthOrders = orders
    .filter((o) => toLocalYearMonthKey(o.createdAt) === monthKey)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const validOrders = monthOrders.filter((o) => o.status !== 'cancelled');
  const cancelledOrders = monthOrders.filter((o) => o.status === 'cancelled');

  const grossSales = validOrders.reduce((s, o) => s + (Number(o.subtotal) || 0), 0);
  const totalDiscounts = validOrders.reduce((s, o) => s + (Number(o.totalDiscount) || 0), 0);
  const totalDeliveryFees = validOrders.reduce((s, o) => s + (Number(o.deliveryFee) || 0), 0);
  const netSales = validOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
  const cashSales = validOrders
    .filter((o) => o.paymentMethod !== 'card_pos')
    .reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
  const cardSales = validOrders
    .filter((o) => o.paymentMethod === 'card_pos')
    .reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
  const cancelledTotal = cancelledOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);

  const monthPayments = payments
    .filter((p) => toLocalYearMonthKey(p.createdAt) === monthKey)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const totalSubscriptionPaidUsd = monthPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  return {
    monthKey,
    monthOrders,
    validOrders,
    cancelledOrders,
    grossSales,
    totalDiscounts,
    totalDeliveryFees,
    netSales,
    cashSales,
    cardSales,
    cancelledTotal,
    monthPayments,
    totalSubscriptionPaidUsd,
  };
}

function orderStatusLabel(status: CustomerOrder['status'], isAr: boolean): string {
  switch (status) {
    case 'completed':
      return isAr ? 'مكتمل' : 'Completed';
    case 'cancelled':
      return isAr ? 'ملغى نهائياً' : 'Cancelled';
    case 'out_for_delivery':
      return isAr ? 'جاري التوصيل' : 'Out for Delivery';
    case 'ready':
      return isAr ? 'جاهز' : 'Ready';
    case 'preparing':
      return isAr ? 'قيد التحضير' : 'Preparing';
    case 'accepted':
      return isAr ? 'تم القبول' : 'Accepted';
    default:
      return isAr ? 'بانتظار القبول' : 'Pending';
  }
}

export function downloadMonthlyStatementPdf(input: MonthlyStatementInput): void {
  const { restaurant, monthKey, orders, payments, lang } = input;
  const isAr = lang === 'ar';
  const cur = restaurant.currency || 'AED';
  const data = computeMonthlyStatementData(monthKey, orders, payments);

  const validRows = data.validOrders.slice(0, 65);
  const cancelledRows = data.cancelledOrders.slice(0, 45);
  const payRows = data.monthPayments.slice(0, 25);

  const width = 1080;
  const pad = 42;
  const estimatedHeight =
    480 +
    Math.max(1, validRows.length) * 40 +
    120 +
    Math.max(1, cancelledRows.length) * 44 +
    120 +
    Math.max(1, payRows.length) * 38 +
    100;
  const height = Math.min(14000, Math.max(760, estimatedHeight));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#0B4F3C';
  ctx.fillRect(0, 0, width, 18);

  ctx.direction = isAr ? 'rtl' : 'ltr';
  const startX = isAr ? width - pad : pad;
  const endX = isAr ? pad : width - pad;

  let y = 62;
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `الكشف الشهري الشامل للمطعم — ${restaurant.name}`
      : `Monthly Restaurant Statement — ${restaurant.nameEn}`,
    startX,
    y
  );

  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillStyle = '#0B4F3C';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(monthKey, endX, y);
  y += 30;

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#4B5563';
  ctx.font = '14px Cairo, sans-serif';
  const metaParts = [
    `${isAr ? 'تاريخ الاستخراج:' : 'Generated:'} ${new Date().toLocaleDateString()}`,
    restaurant.ownerName ? `${isAr ? 'المالك:' : 'Owner:'} ${restaurant.ownerName}` : '',
    restaurant.taxNumber ? `${isAr ? 'الرقم الضريبي TRN:' : 'TRN:'} ${restaurant.taxNumber}` : '',
  ].filter(Boolean);
  ctx.fillText(metaParts.join('   |   '), startX, y);
  y += 32;

  // 4 Summary KPI Boxes
  const boxGap = 14;
  const boxW = (width - pad * 2 - boxGap * 3) / 4;
  const boxH = 104;
  const cards = [
    {
      bg: '#ECFDF5',
      border: '#A7F3D0',
      labelColor: '#065F46',
      valColor: '#047857',
      title: isAr ? 'صافي المبيعات (الفعالة)' : 'Net Sales (Valid)',
      val: `${cur}${data.netSales.toFixed(2)}`,
      sub: isAr
        ? `${data.validOrders.length} طلب فعّال · توصيل ${cur}${data.totalDeliveryFees.toFixed(0)}`
        : `${data.validOrders.length} valid · deliv ${cur}${data.totalDeliveryFees.toFixed(0)}`,
    },
    {
      bg: '#F0F9FF',
      border: '#BAE6FD',
      labelColor: '#075985',
      valColor: '#0369A1',
      title: isAr ? 'كاش vs بطاقة POS' : 'Cash vs POS Card',
      val: `${cur}${data.cashSales.toFixed(0)} / ${cur}${data.cardSales.toFixed(0)}`,
      sub: isAr
        ? `خصومات ممنوحة: -${cur}${data.totalDiscounts.toFixed(2)}`
        : `Discounts: -${cur}${data.totalDiscounts.toFixed(2)}`,
    },
    {
      bg: '#FEF2F2',
      border: '#FECACA',
      labelColor: '#991B1B',
      valColor: '#B91C1C',
      title: isAr ? 'الطلبات الملغاة' : 'Cancelled Orders',
      val: `${data.cancelledOrders.length} (${cur}${data.cancelledTotal.toFixed(2)})`,
      sub: isAr ? 'ملغاة نهائياً وغير محتسبة' : 'Permanently cancelled',
    },
    {
      bg: '#FFFBEB',
      border: '#FDE68A',
      labelColor: '#92400E',
      valColor: '#B45309',
      title: isAr ? 'مدفوعات الاشتراك بالمنصة' : 'Platform Subscription Paid',
      val: `$${data.totalSubscriptionPaidUsd.toFixed(2)}`,
      sub: isAr ? `${data.monthPayments.length} عملية دفع هذا الشهر` : `${data.monthPayments.length} payment(s)`,
    },
  ];

  cards.forEach((c, idx) => {
    const bx = pad + idx * (boxW + boxGap);
    ctx.fillStyle = c.bg;
    ctx.fillRect(bx, y, boxW, boxH);
    ctx.strokeStyle = c.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, y, boxW, boxH);

    ctx.textAlign = 'center';
    ctx.fillStyle = c.labelColor;
    ctx.font = 'bold 13px Cairo, sans-serif';
    ctx.fillText(c.title, bx + boxW / 2, y + 26);

    ctx.fillStyle = c.valColor;
    ctx.font = 'bold 19px Cairo, sans-serif';
    ctx.fillText(c.val, bx + boxW / 2, y + 58);

    ctx.fillStyle = '#4B5563';
    ctx.font = '12px Cairo, sans-serif';
    ctx.fillText(c.sub, bx + boxW / 2, y + 84);
  });
  y += boxH + 34;

  // Section 1: Valid Orders (Sales)
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `1) المبيعات والطلبات الفعّالة (${data.validOrders.length})`
      : `1) Valid Orders & Sales (${data.validOrders.length})`,
    startX,
    y
  );
  y += 24;

  ctx.fillStyle = '#ECFDF5';
  ctx.fillRect(pad, y - 20, width - pad * 2, 32);
  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 13px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'الطلب · العميل · النوع' : 'Order · Customer · Type', startX - 10, y);
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'الدفع · الحالة · التوصيل · الإجمالي · التاريخ' : 'Pay · Status · Deliv · Total · Date', isAr ? pad + 10 : width - pad - 10, y);
  y += 30;

  if (validRows.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B7280';
    ctx.font = '14px Cairo, sans-serif';
    ctx.fillText(isAr ? 'لا توجد طلبات فعّالة في هذا الشهر.' : 'No valid orders in this month.', width / 2, y);
    y += 34;
  } else {
    for (const ord of validRows) {
      ctx.fillStyle = '#111827';
      ctx.font = '14px Cairo, sans-serif';
      ctx.textAlign = isAr ? 'right' : 'left';
      const fLabel =
        ord.fulfillmentType === 'delivery'
          ? isAr ? 'توصيل' : 'Delivery'
          : ord.fulfillmentType === 'pickup'
          ? isAr ? 'استلام' : 'Pickup'
          : isAr ? `طاولة ${ord.tableNumber || ''}` : `Table ${ord.tableNumber || ''}`;
      ctx.fillText(`#${ord.orderNumber} · ${ord.customerName} (${fLabel})`, startX - 10, y);

      ctx.textAlign = isAr ? 'left' : 'right';
      const pLabel = ord.paymentMethod === 'card_pos' ? (isAr ? 'بطاقة POS' : 'POS Card') : isAr ? 'كاش' : 'Cash';
      const dStr = new Date(ord.createdAt).toLocaleDateString();
      ctx.fillText(
        `${pLabel} · ${orderStatusLabel(ord.status, isAr)} · ${ord.currency}${ord.deliveryFee.toFixed(0)} · ${ord.currency}${ord.grandTotal.toFixed(2)} · ${dStr}`,
        isAr ? pad + 10 : width - pad - 10,
        y
      );
      y += 12;
      ctx.strokeStyle = '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      y += 26;
    }
    if (data.validOrders.length > validRows.length) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6B7280';
      ctx.font = 'italic 12px Cairo, sans-serif';
      ctx.fillText(
        isAr
          ? `+ ${data.validOrders.length - validRows.length} طلب إضافي (يرجى تحميل ملف Excel CSV لعرض كافة الصفوف)`
          : `+ ${data.validOrders.length - validRows.length} more orders (use Excel CSV export for full ledger)`,
        width / 2,
        y
      );
      y += 24;
    }
  }

  y += 18;
  // Section 2: Cancelled Orders
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#991B1B';
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `2) الطلبات الملغاة نهائياً (${data.cancelledOrders.length} — ${cur}${data.cancelledTotal.toFixed(2)})`
      : `2) Permanently Cancelled Orders (${data.cancelledOrders.length} — ${cur}${data.cancelledTotal.toFixed(2)})`,
    startX,
    y
  );
  y += 24;

  ctx.fillStyle = '#FEF2F2';
  ctx.fillRect(pad, y - 20, width - pad * 2, 32);
  ctx.fillStyle = '#991B1B';
  ctx.font = 'bold 13px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'الطلب · العميل · الأصناف' : 'Order · Customer · Items', startX - 10, y);
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'ألغي بمعرفة (المالك/المشرف) · القيمة · التاريخ' : 'Cancelled By · Value · Date', isAr ? pad + 10 : width - pad - 10, y);
  y += 30;

  if (cancelledRows.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B7280';
    ctx.font = '14px Cairo, sans-serif';
    ctx.fillText(isAr ? 'لا توجد طلبات ملغاة في هذا الشهر.' : 'No cancelled orders in this month.', width / 2, y);
    y += 34;
  } else {
    for (const ord of cancelledRows) {
      ctx.fillStyle = '#991B1B';
      ctx.font = 'bold 14px Cairo, sans-serif';
      ctx.textAlign = isAr ? 'right' : 'left';
      const itemsSummary = ord.items
        .slice(0, 2)
        .map((it) => `${it.quantity}×${isAr ? it.name : it.nameEn}`)
        .join(', ');
      ctx.fillText(`#${ord.orderNumber} · ${ord.customerName} (${itemsSummary})`, startX - 10, y);

      ctx.textAlign = isAr ? 'left' : 'right';
      const roleLabel = ord.cancelledByRole === 'supervisor' ? (isAr ? 'المشرف' : 'Supervisor') : isAr ? 'المالك' : 'Owner';
      const byName = ord.cancelledByName ? `${roleLabel}: ${ord.cancelledByName}` : isAr ? 'غير محدد' : 'N/A';
      const dStr = new Date(ord.cancelledAt || ord.createdAt).toLocaleDateString();
      ctx.fillText(
        `${byName} · ${ord.currency}${ord.grandTotal.toFixed(2)} · ${dStr}`,
        isAr ? pad + 10 : width - pad - 10,
        y
      );
      y += 12;
      ctx.strokeStyle = '#FECACA';
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      y += 28;
    }
  }

  y += 18;
  // Section 3: Platform Subscription Payments
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#92400E';
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.fillText(
    isAr
      ? `3) مدفوعات باقة الاشتراك بالمنصة (${data.monthPayments.length} — $${data.totalSubscriptionPaidUsd.toFixed(2)})`
      : `3) Platform Subscription Payments (${data.monthPayments.length} — $${data.totalSubscriptionPaidUsd.toFixed(2)})`,
    startX,
    y
  );
  y += 24;

  ctx.fillStyle = '#FFFBEB';
  ctx.fillRect(pad, y - 20, width - pad * 2, 32);
  ctx.fillStyle = '#92400E';
  ctx.font = 'bold 13px Cairo, sans-serif';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillText(isAr ? 'رقم العملية / المرجع · الباقة' : 'Transaction Ref · Plan', startX - 10, y);
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillText(isAr ? 'الدورة · المبلغ المدفوع (USD) · التاريخ' : 'Cycle · Paid (USD) · Date', isAr ? pad + 10 : width - pad - 10, y);
  y += 30;

  if (payRows.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B7280';
    ctx.font = '14px Cairo, sans-serif';
    ctx.fillText(isAr ? 'لم يتم تسجيل مدفوعات اشتراك في هذا الشهر.' : 'No subscription payments recorded in this month.', width / 2, y);
  } else {
    for (const p of payRows) {
      ctx.fillStyle = '#111827';
      ctx.font = '14px Cairo, sans-serif';
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillText(`${p.paypalOrderId} · ${p.planId.toUpperCase()}`, startX - 10, y);

      ctx.textAlign = isAr ? 'left' : 'right';
      ctx.fillText(
        `${p.billingCycle} · $${p.amount.toFixed(2)} · ${new Date(p.createdAt).toLocaleDateString()}`,
        isAr ? pad + 10 : width - pad - 10,
        y
      );
      y += 12;
      ctx.strokeStyle = '#FDE68A';
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(width - pad, y);
      ctx.stroke();
      y += 26;
    }
  }

  const pdf = buildPdfFromJpegDataUrl(canvas.toDataURL('image/jpeg', 0.93), width, height);
  triggerBlobDownload(pdf, `monthly-statement-${monthKey}.pdf`);
}

function csvCell(val: string | number | undefined | null): string {
  const s = val === undefined || val === null ? '' : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

export function downloadMonthlyStatementCsv(input: MonthlyStatementInput): void {
  const { restaurant, monthKey, orders, payments, lang } = input;
  const isAr = lang === 'ar';
  const cur = restaurant.currency || 'AED';
  const data = computeMonthlyStatementData(monthKey, orders, payments);

  const lines: string[] = [];
  lines.push([csvCell(isAr ? 'الكشف الشهري الشامل' : 'Monthly Statement'), csvCell(isAr ? restaurant.name : restaurant.nameEn), csvCell(monthKey)].join(','));
  if (restaurant.ownerName) {
    lines.push([csvCell(isAr ? 'المالك' : 'Owner'), csvCell(restaurant.ownerName)].join(','));
  }
  lines.push('');
  lines.push([csvCell(isAr ? 'ملخص الشهر' : 'Monthly Summary'), csvCell(isAr ? 'القيمة' : 'Value')].join(','));
  lines.push([csvCell(isAr ? 'الطلبات الفعالة (المباعة)' : 'Valid Orders'), csvCell(data.validOrders.length)].join(','));
  lines.push([csvCell(isAr ? 'المبيعات قبل الخصم' : 'Gross Sales'), csvCell(`${cur}${data.grossSales.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'الخصومات' : 'Discounts'), csvCell(`-${cur}${data.totalDiscounts.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'رسوم التوصيل' : 'Delivery Fees'), csvCell(`${cur}${data.totalDeliveryFees.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'صافي المبيعات' : 'Net Sales'), csvCell(`${cur}${data.netSales.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'مبيعات الكاش' : 'Cash Sales'), csvCell(`${cur}${data.cashSales.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'مبيعات بطاقة POS' : 'POS Card Sales'), csvCell(`${cur}${data.cardSales.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'الطلبات الملغاة' : 'Cancelled Orders'), csvCell(data.cancelledOrders.length)].join(','));
  lines.push([csvCell(isAr ? 'إجمالي قيمة الملغى' : 'Cancelled Value'), csvCell(`${cur}${data.cancelledTotal.toFixed(2)}`)].join(','));
  lines.push([csvCell(isAr ? 'مدفوعات الاشتراك بالمنصة (USD)' : 'Platform Subscription Paid (USD)'), csvCell(`$${data.totalSubscriptionPaidUsd.toFixed(2)}`)].join(','));

  lines.push('');
  lines.push(
    [
      csvCell(isAr ? 'رقم الطلب' : 'Order #'),
      csvCell(isAr ? 'التاريخ' : 'Date'),
      csvCell(isAr ? 'العميل' : 'Customer'),
      csvCell(isAr ? 'الهاتف' : 'Phone'),
      csvCell(isAr ? 'النوع' : 'Type'),
      csvCell(isAr ? 'طريقة الدفع' : 'Payment'),
      csvCell(isAr ? 'الحالة' : 'Status'),
      csvCell(isAr ? 'المجموع الفرعي' : 'Subtotal'),
      csvCell(isAr ? 'الخصم' : 'Discount'),
      csvCell(isAr ? 'رسوم التوصيل' : 'Delivery Fee'),
      csvCell(isAr ? 'الإجمالي' : 'Grand Total'),
      csvCell(isAr ? 'ألغي بمعرفة' : 'Cancelled By'),
      csvCell(isAr ? 'صفة الملغي' : 'Authorizer Role'),
      csvCell(isAr ? 'تاريخ الإلغاء' : 'Cancelled At'),
      csvCell(isAr ? 'الأصناف' : 'Items'),
    ].join(',')
  );

  for (const ord of data.monthOrders) {
    const itemsText = ord.items
      .map((it) => `${it.quantity}x ${isAr ? it.name : it.nameEn}`)
      .join(' | ');
    const roleTxt =
      ord.status === 'cancelled' && ord.cancelledByRole
        ? ord.cancelledByRole === 'supervisor'
          ? isAr ? 'المشرف' : 'Supervisor'
          : isAr ? 'المالك' : 'Owner'
        : '';
    lines.push(
      [
        csvCell(`#${ord.orderNumber}`),
        csvCell(new Date(ord.createdAt).toLocaleString()),
        csvCell(ord.customerName),
        csvCell(ord.customerPhone),
        csvCell(ord.fulfillmentType),
        csvCell(ord.paymentMethod === 'card_pos' ? (isAr ? 'بطاقة POS' : 'POS Card') : isAr ? 'كاش' : 'Cash'),
        csvCell(orderStatusLabel(ord.status, isAr)),
        csvCell(ord.subtotal.toFixed(2)),
        csvCell(ord.totalDiscount.toFixed(2)),
        csvCell(ord.deliveryFee.toFixed(2)),
        csvCell(ord.grandTotal.toFixed(2)),
        csvCell(ord.cancelledByName || ''),
        csvCell(roleTxt),
        csvCell(ord.cancelledAt ? new Date(ord.cancelledAt).toLocaleString() : ''),
        csvCell(itemsText),
      ].join(',')
    );
  }

  lines.push('');
  lines.push(csvCell(isAr ? 'مدفوعات الاشتراك بالمنصة لهذا الشهر' : 'Platform Subscription Payments'));
  lines.push(
    [
      csvCell(isAr ? 'رقم العملية' : 'Transaction Ref'),
      csvCell(isAr ? 'الباقة' : 'Plan'),
      csvCell(isAr ? 'الدورة' : 'Cycle'),
      csvCell(isAr ? 'المبلغ (USD)' : 'Amount (USD)'),
      csvCell(isAr ? 'التاريخ' : 'Date'),
    ].join(',')
  );
  for (const p of data.monthPayments) {
    lines.push(
      [
        csvCell(p.paypalOrderId),
        csvCell(p.planId),
        csvCell(p.billingCycle),
        csvCell(p.amount.toFixed(2)),
        csvCell(new Date(p.createdAt).toLocaleString()),
      ].join(',')
    );
  }

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, `monthly-statement-${monthKey}.csv`);
}
