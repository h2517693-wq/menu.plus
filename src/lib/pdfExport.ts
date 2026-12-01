import type {
  AdminOverviewResponse,
  CustomerOrder,
  Language,
  MenuCategory,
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

function renderOrderReceiptCanvas(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen' }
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
    order.items.length * 64 +
    deptBuckets.size * 44 +
    (order.fulfillmentType === 'delivery' ? 115 : 20) +
    (isCancelled ? 70 : 0);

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
    ctx.fillRect(pad, y - 28, width - pad * 2, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px Cairo, sans-serif';
    ctx.fillText(isAr ? '*** طلب ملغى · ORDER CANCELLED ***' : '*** ORDER CANCELLED ***', width / 2, y - 2);
    y += 42;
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
  }

  return canvas;
}

export function downloadOrderReceiptPdf(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen' }
): void {
  const canvas = renderOrderReceiptCanvas(order, restaurant, lang, opts);
  const jpeg = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = buildPdfFromJpegDataUrl(jpeg, canvas.width, canvas.height);
  triggerBlobDownload(pdf, `receipt-${order.orderNumber}.pdf`);
}

export function downloadOrderReceiptPng(
  order: CustomerOrder,
  restaurant: Pick<Restaurant, 'name' | 'nameEn' | 'phone'> &
    Partial<Pick<Restaurant, 'address' | 'printerConfig' | 'taxNumber'>>,
  lang: Language,
  opts?: { categories?: MenuCategory[]; ticketMode?: 'customer' | 'kitchen' }
): void {
  const canvas = renderOrderReceiptCanvas(order, restaurant, lang, opts);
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
    ctx.fillStyle = '#111827';
    ctx.font = '15px Cairo, sans-serif';
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(`#${ord.orderNumber} · ${ord.customerName} (${ord.customerPhone})`, startX - 10, y);

    ctx.textAlign = isAr ? 'left' : 'right';
    const dStr = new Date(ord.createdAt).toLocaleDateString();
    ctx.fillText(
      `${ord.fulfillmentType} · ${ord.status} · ${ord.currency}${ord.grandTotal.toFixed(2)} · ${dStr}`,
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
