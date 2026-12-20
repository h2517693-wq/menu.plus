import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { answerWithFreeMenuPlusGuide } from './src/server/assistantGuide.ts';
import { renderStaticLegalHtmlPage } from './src/lib/legalContent.ts';
import {
  createDefaultPosConfig,
  createDefaultPrinterConfig,
  createStarterTablesForRestaurant,
  getDefaultTableImage,
  hashPassword,
  hydrateDbFromCloud,
  isValidAccentTheme,
  isValidHexColor,
  isValidPlanAndCycle,
  isValidTableType,
  mutateDb,
  readDb,
  slugifyRestaurant,
  verifyPassword,
  type DatabaseSchema,
  type FirebaseWebConfig,
  type StoredUser,
} from './src/server/store.ts';
import {
  buildMenuCsv,
  buildOrdersCsv,
  buildPosInvoiceRecord,
  buildWindowsPosBridgeScript,
  computePosSignature,
  dispatchPosWebhookForMenuSync,
  dispatchPosWebhookForOrder,
  generateInvoiceNumber,
  getRestaurantPosCapabilities,
  isSafeExternalPosWebhookUrl,
  normalizePosOrderStatus,
  parseCsvRows,
  recordInboundOrFilePosLog,
  sendSignedPosWebhook,
  timingSafeEqualStr,
} from './src/server/posHub.ts';
import {
  getFirestoreSyncStatus,
  hasFirestoreServiceAccount,
  loadFullPlatformFromFirestore,
  loadMediaFromFirestore,
  loadPublicMenuFromFirestore,
  loadUserWorkspaceDetailed,
  loadUserWorkspaceFromFirestore,
  mergePublicMenuSnapshotIntoDb,
  mergeSnapshotIntoDb,
  saveFullPlatformToFirestore,
  saveUserWorkspaceToFirestore,
  syncMediaIdsToFirestore,
  type FirestoreWorkspaceSnapshot,
} from './src/server/firestoreSync.ts';
import {
  extractInlineImagesInDb,
  isValidMediaApiUrl,
  isValidMediaId,
  normalizeOrPersistImageUrl,
  persistDataUrlToMedia,
  readMediaFromDiskOrCache,
} from './src/server/mediaStore.ts';
import {
  backfillRestaurantMenuTranslations,
  resolveBilingualPair,
} from './src/server/translator.ts';
import {
  BUSINESS_ACTIVITIES,
  FREE_TRIAL_LIMITS,
  FULL_SUPERVISOR_PERMISSIONS,
  MAX_SUPERVISORS_PER_RESTAURANT,
  SUBSCRIPTION_PLANS,
  type BillingCycle,
  type BusinessActivityType,
  type CloudPrintJob,
  type CustomerOrder,
  type CustomerReview,
  type FoodFaqItem,
  type FulfillmentType,
  type KitchenDepartment,
  type KycVerificationStatus,
  type MenuCategory,
  type MenuItem,
  type OrderItemSnapshot,
  type OrderNumberMode,
  type OrderStatus,
  type PaymentRecord,
  type PlanId,
  type PosConfig,
  type PosConnectionMode,
  type PosSyncToggles,
  type PrinterConfig,
  type PrinterTriggerMode,
  type PromoCode,
  type PublicPlatformConfig,
  type PublicUser,
  type ReservationStatus,
  type Restaurant,
  type RestaurantNotification,
  type RestaurantSocialLinks,
  type RestaurantSupervisor,
  type RestaurantTable,
  type RestaurantWaiter,
  type RestaurantDriver,
  type SupervisorPermissions,
  type TableReservation,
  type TableShape,
  type TableStatus,
  type TableType,
} from './src/types.ts';

function buildServerReceiptData(
  restaurant: Restaurant,
  order: CustomerOrder,
  printer: PrinterConfig,
  categories: MenuCategory[] = []
): { receiptText: string; escposBase64: string } {
  const cols = printer.paperWidth === '58mm' ? 32 : 46;
  const line = '-'.repeat(cols);
  const itemsToPrint =
    Array.isArray(printer.categoryIds) && printer.categoryIds.length > 0
      ? order.items.filter((it) => !it.categoryId || printer.categoryIds!.includes(it.categoryId))
      : order.items;
  const isCancelled = order.status === 'cancelled';
  const isKitchenTicket = printer.ticketMode === 'kitchen' || printer.showItemPrices === false;
  const showRestPhone = !isKitchenTicket && printer.showRestaurantPhone !== false && Boolean(restaurant.whatsappNumber || restaurant.phone);
  const showRestAddr = !isKitchenTicket && printer.showRestaurantAddress !== false && Boolean(restaurant.address);
  const showCustPhone = !isKitchenTicket && printer.showCustomerPhone !== false && Boolean(order.customerPhone);
  const showPrices = !isKitchenTicket && printer.showItemPrices !== false;
  const showHeader = printer.showHeaderNote !== false && Boolean(printer.headerNote);
  const showFooter = !isKitchenTicket && printer.showFooterNote !== false && Boolean(printer.footerNote);
  const taxNum = !isKitchenTicket ? (restaurant.taxNumber || '').trim() : '';

  const catMap = new Map<string, MenuCategory>();
  for (const c of categories) catMap.set(c.id, c);

  const itemLines: string[] = [];
  if (isKitchenTicket) {
    const deptGroups = new Map<string, { label: string; items: typeof itemsToPrint }>();
    for (const it of itemsToPrint) {
      const cat = it.categoryId ? catMap.get(it.categoryId) : undefined;
      const key = cat?.id || '_other';
      const label = cat ? cat.nameEn || cat.name : 'General Kitchen';
      if (!deptGroups.has(key)) deptGroups.set(key, { label, items: [] });
      deptGroups.get(key)!.items.push(it);
    }
    for (const grp of deptGroups.values()) {
      itemLines.push(`=== DEPT: ${grp.label} ===`);
      for (const it of grp.items) {
        itemLines.push(`${it.quantity}x ${it.nameEn || it.name}`);
      }
      itemLines.push('');
    }
  } else {
    for (const it of itemsToPrint) {
      itemLines.push(
        `${it.quantity}x ${(it.nameEn || it.name).slice(0, Math.max(12, cols - 14))}  ${restaurant.currency}${it.lineTotal.toFixed(2)}`
      );
    }
  }

  const addrParts = [order.deliveryLocation || '', order.buildingName || ''];
  if (order.floorNumber) addrParts.push(`Fl ${order.floorNumber}`);
  if (order.apartmentNumber) addrParts.push(`Apt ${order.apartmentNumber}`);
  const fullAddr = addrParts.filter(Boolean).join(' - ');

  const lines: string[] = [
    ...(isCancelled
      ? ['*'.repeat(cols), '*** ORDER CANCELLED / طلب ملغى ***', '*'.repeat(cols)]
      : []),
    restaurant.nameEn || restaurant.name || 'Menu Plus POS',
    isKitchenTicket
      ? printer.printerName
        ? `DEPT TICKET: ${printer.printerName}`
        : 'DEPARTMENT KITCHEN TICKET (PLAIN)'
      : printer.printerName
      ? `PRINTER: ${printer.printerName}`
      : 'CUSTOMER RECEIPT',
    ...(taxNum ? [`TRN: ${taxNum}`] : []),
    ...(!isKitchenTicket ? [`INVOICE: ${generateInvoiceNumber(restaurant, order)}`] : []),
    ...(showRestPhone ? [restaurant.whatsappNumber || restaurant.phone] : []),
    ...(showRestAddr ? [restaurant.address || ''] : []),
    ...(showHeader && printer.headerNote ? [printer.headerNote] : []),
    line,
    `ORDER: #${order.orderNumber} (${order.fulfillmentType.toUpperCase()})${isCancelled ? ' [CANCELLED]' : ''}`,
    ...(order.tableNumber ? [`TABLE: ${order.tableNumber}`] : []),
    `CUSTOMER: ${order.customerName}${showCustPhone ? ` (${order.customerPhone})` : ''}`,
    ...(!isKitchenTicket ? [`PAYMENT: ${order.paymentMethod === 'card_pos' ? 'CARD (POS)' : 'CASH'}`] : []),
    ...(order.fulfillmentType === 'delivery' && fullAddr ? [`ADDR: ${fullAddr.slice(0, cols - 6)}`] : []),
    `TIME: ${new Date(order.createdAt).toLocaleString('en-US')}`,
    line,
    ...itemLines,
    line,
    ...(showPrices
      ? [
          `SUBTOTAL: ${restaurant.currency}${order.subtotal.toFixed(2)}`,
          ...(order.totalDiscount > 0
            ? [`DISCOUNT: -${restaurant.currency}${order.totalDiscount.toFixed(2)}`]
            : []),
          ...(order.fulfillmentType === 'delivery'
            ? [
                order.deliveryFee > 0
                  ? `DELIVERY FEE: ${restaurant.currency}${order.deliveryFee.toFixed(2)}`
                  : 'DELIVERY FEE: FREE DELIVERY',
              ]
            : []),
          `TOTAL: ${restaurant.currency}${order.grandTotal.toFixed(2)}`,
        ]
      : []),
    ...(order.deliveryNotes ? [`NOTE: ${order.deliveryNotes}`] : []),
    ...(showFooter && printer.footerNote ? [line, printer.footerNote] : []),
    ...(isCancelled
      ? [
          `*** ORDER CANCELLED / طلب ملغى ***`,
          ...(order.cancelledByName
            ? [
                `BY: ${order.cancelledByName} (${
                  order.cancelledByRole === 'supervisor' ? 'Supervisor' : 'Owner'
                })`,
              ]
            : []),
        ]
      : []),
    '',
  ];
  const receiptText = lines.join('\n');
  const bytes: number[] = [0x1b, 0x40]; // ESC @ init
  const textBytes = Buffer.from(receiptText + '\n\n\n', 'utf8');
  for (const b of textBytes) bytes.push(b);
  if (printer.autoCut !== false) {
    bytes.push(0x1d, 0x56, 0x42, 0x00); // GS V B 0 partial cut
  }
  return {
    receiptText,
    escposBase64: Buffer.from(bytes).toString('base64'),
  };
}

function resolveCashierPrintMode(printer?: Partial<PrinterConfig>): 'auto_on_accept' | 'manual_click' {
  if (printer?.cashierPrintMode === 'manual_click') return 'manual_click';
  if (printer?.cashierPrintMode === 'auto_on_accept') return 'auto_on_accept';
  if (printer?.printTrigger === 'manual') return 'manual_click';
  return 'auto_on_accept';
}

function isCashierPrinterConfig(printer: Partial<PrinterConfig>): boolean {
  return Boolean(printer.isPrimary) || printer.ticketMode !== 'kitchen';
}

function hasExistingCashierJobForOrder(
  jobs: CloudPrintJob[],
  restaurantId: string,
  orderId: string
): boolean {
  const key = `cashier:${orderId}`;
  return jobs.some(
    (j) =>
      j.restaurantId === restaurantId &&
      (j.idempotencyKey === key || (j.orderId === orderId && j.isCashier === true && !j.isReprint))
  );
}

function queueAutoPrintJobsForOrder(
  draft: DatabaseSchema,
  restaurant: Restaurant,
  order: CustomerOrder,
  event: 'on_create' | 'on_accept'
): CloudPrintJob[] {
  if (!getRestaurantPlanCapabilities(restaurant).canUseThermalPrinter) return [];
  const allConfigured = (
    Array.isArray(restaurant.printers) && restaurant.printers.length > 0
      ? restaurant.printers
      : restaurant.printerConfig
      ? [restaurant.printerConfig]
      : []
  ).filter((p) => p && p.registered);

  if (allConfigured.length === 0) return [];
  if (!Array.isArray(draft.printJobs)) draft.printJobs = [];

  const createdCashierJobs: CloudPrintJob[] = [];
  for (const printer of allConfigured) {
    const isCashier = isCashierPrinterConfig(printer);
    if (isCashier) {
      // Cashier printer follows dedicated cashierPrintMode (auto_on_accept vs manual_click)
      const cashierMode = resolveCashierPrintMode(printer);
      if (cashierMode === 'manual_click') continue;
      if (event !== 'on_accept') continue;
      // Only enqueue to cloud/bridge queue for network/bridge printers (or legacy printers without explicit usb/serial/system)
      if (
        printer.connectionType === 'usb' ||
        printer.connectionType === 'serial' ||
        printer.connectionType === 'system'
      ) {
        continue;
      }
      if (hasExistingCashierJobForOrder(draft.printJobs, restaurant.id, order.id)) continue;
    } else {
      // Preserve existing behavior for non-cashier printers untouched
      if (!printer.autoPrintNewOrders) continue;
      const trigger: PrinterTriggerMode = printer.printTrigger || 'on_create';
      if (trigger !== event) continue;
    }

    if (
      Array.isArray(printer.orderTypes) &&
      printer.orderTypes.length > 0 &&
      !printer.orderTypes.includes(order.fulfillmentType)
    ) {
      continue;
    }
    const itemsMatched =
      isCashier
        ? order.items.length > 0
        : Array.isArray(printer.categoryIds) && printer.categoryIds.length > 0
        ? order.items.some((it) => it.categoryId && printer.categoryIds!.includes(it.categoryId))
        : order.items.length > 0;
    if (!itemsMatched) continue;

    const { receiptText, escposBase64 } = buildServerReceiptData(
      restaurant,
      order,
      printer,
      draft.categories.filter((c) => c.restaurantId === restaurant.id)
    );
    const job: CloudPrintJob = {
      id: `job_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: restaurant.id,
      printerId: printer.id || 'prt_primary',
      printerName: printer.printerName || (isCashier ? 'Cashier Printer' : 'POS Printer'),
      ticketMode: isCashier ? 'customer' : printer.ticketMode,
      isCashier,
      escposIsRaster: false,
      ipAddress: printer.ipAddress || undefined,
      port: printer.port || 9100,
      paperWidth: printer.paperWidth || '80mm',
      copies: Math.max(1, Math.min(5, printer.copies || 1)),
      orderId: order.id,
      orderNumber: order.orderNumber,
      receiptText,
      escposBase64,
      departmentItems: order.items,
      orderMeta: buildOrderMetaSnapshot(order),
      status: 'queued',
      idempotencyKey: isCashier ? `cashier:${order.id}` : undefined,
      target: printer.ipAddress
        ? `${printer.ipAddress}:${printer.port || 9100}`
        : printer.printerName || 'Cashier Printer',
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    draft.printJobs.push(job);
    if (isCashier) createdCashierJobs.push(job);
  }
  if (draft.printJobs.length > 300) {
    draft.printJobs = draft.printJobs.slice(-300);
  }
  return createdCashierJobs;
}

function resolveItemKitchenDepartmentIds(
  item: OrderItemSnapshot,
  departments: KitchenDepartment[],
  catMap: Map<string, MenuCategory>,
  itemMap?: Map<string, MenuItem>
): string[] {
  const nonCashierDepts = departments.filter((d) => d && d.enabled !== false && !d.isCashier);
  const deptIds = new Set(nonCashierDepts.map((d) => d.id));
  if (deptIds.size === 0) return [];
  if (item.kitchenDepartmentId && deptIds.has(item.kitchenDepartmentId)) {
    return [item.kitchenDepartmentId];
  }
  const menuItem = itemMap?.get(item.itemId);
  if (menuItem?.kitchenDepartmentId && deptIds.has(menuItem.kitchenDepartmentId)) {
    return [menuItem.kitchenDepartmentId];
  }
  const effectiveCatId = item.categoryId || menuItem?.categoryId;
  const cat = effectiveCatId ? catMap.get(effectiveCatId) : undefined;
  if (cat?.kitchenDepartmentId && deptIds.has(cat.kitchenDepartmentId)) {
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

function buildOrderMetaSnapshot(order: CustomerOrder): CloudPrintJob['orderMeta'] {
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

function buildDepartmentReceiptData(
  restaurant: Restaurant,
  order: CustomerOrder,
  dept: KitchenDepartment,
  deptItems: OrderItemSnapshot[],
  lang: 'ar' | 'en' = 'ar'
): { receiptText: string; escposBase64: string } {
  const cols = dept.paperWidth === '58mm' ? 32 : 46;
  const line = '-'.repeat(cols);
  const isCancelled = order.status === 'cancelled';
  const showPrices = Boolean(dept.isCashier);
  const deptTitle = lang === 'en' ? dept.nameEn || dept.name : `${dept.name}${dept.nameEn && dept.nameEn !== dept.name ? ` (${dept.nameEn})` : ''}`;

  const itemLines: string[] = [];
  for (const it of deptItems) {
    const itemLabel = lang === 'en' ? it.nameEn || it.name : it.name || it.nameEn;
    if (showPrices) {
      itemLines.push(`${it.quantity}x ${itemLabel}  —  ${restaurant.currency}${it.lineTotal.toFixed(2)}`);
    } else {
      itemLines.push(`${it.quantity}x ${itemLabel}`);
    }
    if (it.notes) {
      itemLines.push(`   • ${it.notes}`);
    }
  }

  const addrParts = [order.deliveryLocation || '', order.buildingName || ''];
  if (order.floorNumber) addrParts.push(`Fl ${order.floorNumber}`);
  if (order.apartmentNumber) addrParts.push(`Apt ${order.apartmentNumber}`);
  const fullAddr = addrParts.filter(Boolean).join(' - ');

  const fulfillmentLabel =
    order.fulfillmentType === 'delivery'
      ? lang === 'en' ? 'DELIVERY' : 'توصيل'
      : order.fulfillmentType === 'pickup'
      ? lang === 'en' ? 'PICKUP' : 'استلام من المطعم'
      : lang === 'en' ? `DINE-IN · TABLE ${order.tableNumber || '01'}` : `طاولة ${order.tableNumber || '01'}`;

  const lines: string[] = [
    ...(isCancelled
      ? ['*'.repeat(cols), '*** ORDER CANCELLED / طلب ملغى ***', '*'.repeat(cols)]
      : []),
    restaurant.name || restaurant.nameEn || 'Menu Plus POS',
    dept.isCashier
      ? `=== الكاشير / CASHIER RECEIPT ===`
      : `=== قسم: ${deptTitle} ===`,
    ...(showPrices && restaurant.taxNumber ? [`TRN: ${restaurant.taxNumber}`] : []),
    ...(showPrices ? [`INVOICE: ${generateInvoiceNumber(restaurant, order)}`] : []),
    line,
    `ORDER: #${order.orderNumber} (${fulfillmentLabel})${isCancelled ? ' [CANCELLED]' : ''}`,
    ...(order.tableNumber ? [`TABLE: ${order.tableNumber}`] : []),
    `CUSTOMER: ${order.customerName}${showPrices && order.customerPhone ? ` (${order.customerPhone})` : ''}`,
    ...(showPrices ? [`PAYMENT: ${order.paymentMethod === 'card_pos' ? 'CARD (POS)' : 'CASH'}`] : []),
    ...(showPrices && order.fulfillmentType === 'delivery' && fullAddr ? [`ADDR: ${fullAddr.slice(0, cols)}`] : []),
    `TIME: ${new Date(order.createdAt).toLocaleString(lang === 'en' ? 'en-US' : 'en-GB')}`,
    line,
    ...itemLines,
    line,
    ...(showPrices
      ? [
          `SUBTOTAL: ${restaurant.currency}${order.subtotal.toFixed(2)}`,
          ...(order.totalDiscount > 0 ? [`DISCOUNT: -${restaurant.currency}${order.totalDiscount.toFixed(2)}`] : []),
          ...(order.fulfillmentType === 'delivery'
            ? [
                order.deliveryFee > 0
                  ? `DELIVERY FEE: ${restaurant.currency}${order.deliveryFee.toFixed(2)}`
                  : 'DELIVERY FEE: FREE',
              ]
            : []),
          `TOTAL: ${restaurant.currency}${order.grandTotal.toFixed(2)}`,
        ]
      : [
          lang === 'en'
            ? `ITEMS COUNT: ${deptItems.reduce((s, i) => s + i.quantity, 0)}`
            : `عدد الأصناف: ${deptItems.reduce((s, i) => s + i.quantity, 0)}`,
        ]),
    ...(order.deliveryNotes ? [`NOTE: ${order.deliveryNotes}`] : []),
    '',
  ];

  const receiptText = lines.join('\n');
  const bytes: number[] = [0x1b, 0x40];
  const textBytes = Buffer.from(receiptText + '\n\n\n', 'utf8');
  for (const b of textBytes) bytes.push(b);
  bytes.push(0x1d, 0x56, 0x42, 0x00);

  return {
    receiptText,
    escposBase64: Buffer.from(bytes).toString('base64'),
  };
}

const UNASSIGNED_DEPT_ID = 'kdept_unassigned';

function queueKitchenDepartmentPrintJobs(
  draft: DatabaseSchema,
  restaurant: Restaurant,
  order: CustomerOrder,
  options: {
    mode: 'auto' | 'all' | 'cashier' | 'kitchen_only' | 'department' | 'reprint';
    departmentId?: string;
    event?: 'on_create' | 'on_accept';
    lang?: 'ar' | 'en';
  }
): CloudPrintJob[] {
  if (getRestaurantAccessState(restaurant).isExpired) return [];
  const allDepts = (Array.isArray(restaurant.kitchenDepartments) ? restaurant.kitchenDepartments : [])
    .filter((d) => d && d.enabled !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  if (allDepts.length === 0) return [];

  if (!Array.isArray(draft.printJobs)) draft.printJobs = [];
  const restCats = draft.categories.filter((c) => c.restaurantId === restaurant.id);
  const catMap = new Map<string, MenuCategory>();
  for (const c of restCats) catMap.set(c.id, c);
  const restItems = draft.menuItems.filter((it) => it.restaurantId === restaurant.id);
  const itemMap = new Map<string, MenuItem>();
  for (const it of restItems) itemMap.set(it.id, it);

  const nonCashierDepts = allDepts.filter((d) => !d.isCashier);
  const assignedIndexes = new Set<number>();
  if (nonCashierDepts.length > 0) {
    order.items.forEach((it, idx) => {
      if (resolveItemKitchenDepartmentIds(it, allDepts, catMap, itemMap).length > 0) {
        assignedIndexes.add(idx);
      }
    });
  }

  const targetDepts =
    options.mode === 'cashier'
      ? allDepts.filter((d) => d.isCashier)
      : options.mode === 'kitchen_only'
      ? nonCashierDepts
      : (options.mode === 'department' || options.mode === 'reprint') && options.departmentId
      ? options.departmentId === UNASSIGNED_DEPT_ID
        ? []
        : allDepts.filter((d) => d.id === options.departmentId)
      : options.mode === 'auto'
      ? allDepts.filter((d) => d.autoPrint !== false)
      : allDepts;

  const orderMeta = buildOrderMetaSnapshot(order);
  const createdJobs: CloudPrintJob[] = [];
  for (const dept of targetDepts) {
    if (options.mode === 'auto') {
      if (dept.isCashier) {
        if (resolveCashierPrintMode(restaurant.printerConfig) === 'manual_click') continue;
        if (options.event !== 'on_accept') continue;
        if (hasExistingCashierJobForOrder(draft.printJobs, restaurant.id, order.id)) continue;
      } else {
        const alreadyAutoQueued = draft.printJobs.some(
          (j) => j.restaurantId === restaurant.id && j.orderId === order.id && j.departmentId === dept.id
        );
        if (alreadyAutoQueued) continue;
      }
    }

    const matchedItems = dept.isCashier
      ? order.items
      : order.items.filter((it) => resolveItemKitchenDepartmentIds(it, allDepts, catMap, itemMap).includes(dept.id));

    if (matchedItems.length === 0) continue;

    const { receiptText, escposBase64 } = buildDepartmentReceiptData(
      restaurant,
      order,
      dept,
      matchedItems,
      options.lang || 'ar'
    );
    const job: CloudPrintJob = {
      id: `job_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: restaurant.id,
      printerId: dept.id,
      printerName: dept.printerName || dept.name || 'Department Printer',
      departmentId: dept.id,
      departmentName: options.lang === 'en' ? dept.nameEn || dept.name : dept.name,
      ticketMode: dept.isCashier ? 'customer' : 'kitchen',
      isCashier: Boolean(dept.isCashier),
      escposIsRaster: false,
      ipAddress: dept.ipAddress || undefined,
      port: dept.port || 9100,
      paperWidth: dept.paperWidth || '80mm',
      copies: Math.max(1, Math.min(5, dept.copies || 1)),
      orderId: order.id,
      orderNumber: order.orderNumber,
      receiptText,
      escposBase64,
      departmentItems: matchedItems,
      orderMeta,
      status: 'queued',
      idempotencyKey: options.mode === 'auto' && dept.isCashier ? `cashier:${order.id}` : undefined,
      isReprint: options.mode === 'reprint' ? true : undefined,
      target: dept.ipAddress ? `${dept.ipAddress}:${dept.port || 9100}` : dept.printerName || dept.name,
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    draft.printJobs.push(job);
    createdJobs.push(job);
  }

  // Fallback ticket for any unassigned items so no dish is ever lost silently
  const wantsUnassigned =
    options.mode === 'all' ||
    options.mode === 'kitchen_only' ||
    options.mode === 'reprint' ||
    options.mode === 'auto' ||
    (options.mode === 'department' && options.departmentId === UNASSIGNED_DEPT_ID);

  if (wantsUnassigned && nonCashierDepts.length > 0) {
    const unassignedItems = order.items.filter((_, idx) => !assignedIndexes.has(idx));
    if (unassignedItems.length > 0) {
      const alreadyUnassigned =
        options.mode === 'auto' &&
        draft.printJobs.some(
          (j) =>
            j.restaurantId === restaurant.id &&
            j.orderId === order.id &&
            j.departmentId === UNASSIGNED_DEPT_ID
        );
      if (!alreadyUnassigned) {
        const fallbackDept: KitchenDepartment = {
          id: UNASSIGNED_DEPT_ID,
          name: options.lang === 'en' ? 'General Kitchen (Unassigned)' : 'مطبخ عام (أصناف غير موزعة)',
          nameEn: 'General Kitchen (Unassigned)',
          printerName: nonCashierDepts[0]?.printerName || allDepts[0]?.printerName || 'General Kitchen',
          paperWidth: allDepts[0]?.paperWidth === '58mm' ? '58mm' : '80mm',
          copies: 1,
          ticketMode: 'kitchen',
          isCashier: false,
          autoPrint: true,
          categoryIds: [],
          enabled: true,
          sortOrder: 999,
        };
        const { receiptText, escposBase64 } = buildDepartmentReceiptData(
          restaurant,
          order,
          fallbackDept,
          unassignedItems,
          options.lang || 'ar'
        );
        const job: CloudPrintJob = {
          id: `job_${crypto.randomUUID().slice(0, 10)}`,
          restaurantId: restaurant.id,
          printerId: UNASSIGNED_DEPT_ID,
          printerName: fallbackDept.printerName,
          departmentId: UNASSIGNED_DEPT_ID,
          departmentName: fallbackDept.name,
          ticketMode: 'kitchen',
          isCashier: false,
          escposIsRaster: false,
          paperWidth: fallbackDept.paperWidth,
          copies: 1,
          orderId: order.id,
          orderNumber: order.orderNumber,
          receiptText,
          escposBase64,
          departmentItems: unassignedItems,
          orderMeta,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        draft.printJobs.push(job);
        createdJobs.push(job);
      }
    }
  }

  if (draft.printJobs.length > 300) {
    draft.printJobs = draft.printJobs.slice(-300);
  }
  return createdJobs;
}

function parseCliArg(names: string[]): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name && args[i + 1]) return args[i + 1];
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return undefined;
}

const cliPortRaw = parseCliArg(['--port', '-p']);
const parsedCliPort = cliPortRaw ? Number(cliPortRaw) : NaN;
const PORT =
  Number.isFinite(parsedCliPort) && parsedCliPort > 0
    ? parsedCliPort
    : Number(process.env.PORT || 3000);
const HOST = parseCliArg(['--host']) || process.env.HOST || '0.0.0.0';
const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const dbSecret = readDb().platformSettings.sessionSecret;
  if (dbSecret && dbSecret.length >= 16) {
    return dbSecret;
  }
  return FALLBACK_SESSION_SECRET;
}

interface TokenPayload {
  sub: string;
  email: string;
  role: 'restaurant_owner' | 'platform_admin';
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlMs = 7 * 24 * 60 * 60 * 1000): string {
  const full: TokenPayload = { ...payload, exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'platform_admin') {
      res.status(403).json({ error: 'صلاحية مسؤول المنصة مطلوبة لهذا الإجراء.' });
      return;
    }
    next();
  });
}

function isSafeHttpUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeImageUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed.length <= 300;
  }
  if (isValidMediaApiUrl(trimmed)) {
    return trimmed.length <= 200;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_500_000;
  }
  return isSafeHttpUrl(trimmed);
}

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function normalizeDigits(val?: string): string {
  return (val || '').replace(/\D+/g, '').replace(/^00/, '');
}

function cleanEnvValue(val?: string): string {
  return (val || '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function isPlausiblePhone(phone?: string): boolean {
  const digits = normalizeDigits(phone);
  if (digits.length < 7 || digits.length > 16) return false;
  // Strip common 1-3 digit country codes to inspect subscriber digits
  const tail = digits.length > 9 ? digits.slice(-7) : digits;
  if (/^(\d)\1+$/.test(tail)) return false;
  if (tail === '1234567' || tail === '7654321' || digits.endsWith('12345678')) return false;
  return true;
}

function phonesMatch(a?: string, b?: string): boolean {
  const da = normalizeDigits(a);
  const db = normalizeDigits(b);
  if (da.length < 5 || db.length < 5) return false;
  if (da === db) return true;
  const tailA = da.slice(-8);
  const tailB = db.slice(-8);
  return tailA.length >= 6 && (da.endsWith(tailB) || db.endsWith(tailA));
}

function allocateRestaurantOrderNumber(
  draftOrders: CustomerOrder[],
  restDraft: Restaurant
): string {
  const usedNumbers = new Set<string>();
  for (const o of draftOrders) {
    if (o.restaurantId !== restDraft.id) continue;
    const normalized = String(o.orderNumber || '').replace(/^#/, '').trim();
    if (normalized) usedNumbers.add(normalized);
  }

  const mode: OrderNumberMode =
    restDraft.orderNumberMode === 'sequential' ? 'sequential' : 'random';

  if (mode === 'sequential') {
    let seqCandidate =
      typeof restDraft.nextOrderSeq === 'number' &&
      Number.isFinite(restDraft.nextOrderSeq) &&
      restDraft.nextOrderSeq >= 1
        ? Math.floor(restDraft.nextOrderSeq)
        : 1;
    while (usedNumbers.has(String(seqCandidate))) {
      seqCandidate += 1;
    }
    restDraft.nextOrderSeq = seqCandidate + 1;
    return String(seqCandidate);
  }

  // Unlimited unique random order numbers: start at 6 digits (100000..999999)
  // and expand smoothly to 7, 8, 9+ digits without repeating or capping.
  let digits = 6;
  while (usedNumbers.size >= 0.45 * 9 * Math.pow(10, digits - 1) && digits < 14) {
    digits += 1;
  }

  for (let attempt = 0; attempt < 80; attempt++) {
    const activeDigits = attempt > 35 && digits < 14 ? digits + 1 : digits;
    const minVal = Math.pow(10, activeDigits - 1);
    const maxVal = Math.pow(10, activeDigits);
    const candidate = String(crypto.randomInt(minVal, maxVal));
    if (!usedNumbers.has(candidate)) {
      return candidate;
    }
  }

  const fallbackDigits = Math.min(14, digits + 2);
  let fallbackNum = crypto.randomInt(
    Math.pow(10, fallbackDigits - 1),
    Math.pow(10, fallbackDigits)
  );
  while (usedNumbers.has(String(fallbackNum))) {
    fallbackNum += 1;
  }
  return String(fallbackNum);
}

function normalizeSocialUrl(
  platform: keyof RestaurantSocialLinks,
  val: unknown
): string | undefined {
  if (val === undefined) return undefined;
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, 300);
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return '';
  }
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return isSafeHttpUrl(trimmed) ? trimmed : '';
  }
  if (trimmed.startsWith('@') && /^[a-zA-Z0-9._-]{2,64}$/.test(trimmed.slice(1))) {
    const handle = trimmed.slice(1);
    const prefixes: Record<keyof RestaurantSocialLinks, string> = {
      telegram: `https://t.me/${handle}`,
      instagram: `https://instagram.com/${handle}`,
      tiktok: `https://tiktok.com/@${handle}`,
      x: `https://x.com/${handle}`,
      snapchat: `https://snapchat.com/add/${handle}`,
      facebook: `https://facebook.com/${handle}`,
    };
    return prefixes[platform];
  }
  const candidate = `https://${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : '';
}

function sanitizeBusinessActivity(val: unknown): BusinessActivityType {
  if (typeof val === 'string' && BUSINESS_ACTIVITIES.some((b) => b.id === val)) {
    return val as BusinessActivityType;
  }
  return 'general_business';
}

function toPublicUser(u: {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessType?: BusinessActivityType;
  firebaseUid?: string;
  provider: 'email' | 'google';
  role: 'restaurant_owner' | 'platform_admin';
  createdAt: string;
}): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone || '',
    businessType: u.businessType,
    firebaseUid: u.firebaseUid,
    provider: u.provider,
    role: u.role,
    createdAt: u.createdAt,
  };
}

function getRestaurantAccessState(rest: Restaurant): {
  isExpired: boolean;
  isTrial: boolean;
  hasAllPlanPermissions: boolean;
  daysRemaining: number;
  effectiveStatus: 'active' | 'trial' | 'expired';
} {
  if (rest.ownerId === 'system_showcase') {
    return {
      isExpired: false,
      isTrial: false,
      hasAllPlanPermissions: true,
      daysRemaining: 365,
      effectiveStatus: 'active',
    };
  }
  const nowMs = Date.now();
  const expiresMs = new Date(rest.subscriptionExpiresAt).getTime();
  const isExpired =
    !Number.isFinite(expiresMs) || nowMs > expiresMs || rest.subscriptionStatus === 'expired';
  if (isExpired) {
    return {
      isExpired: true,
      isTrial: rest.subscriptionStatus === 'trial',
      hasAllPlanPermissions: false,
      daysRemaining: 0,
      effectiveStatus: 'expired',
    };
  }
  const daysRemaining = Math.max(1, Math.ceil((expiresMs - nowMs) / (24 * 60 * 60 * 1000)));
  const isTrial = rest.subscriptionStatus === 'trial';
  return {
    isExpired: false,
    isTrial,
    hasAllPlanPermissions: !isTrial && rest.planId === 'enterprise',
    daysRemaining,
    effectiveStatus: isTrial ? 'trial' : 'active',
  };
}

function getRestaurantPlanCapabilities(rest: Restaurant): {
  effectiveTier: PlanId;
  maxItems: number;
  maxCategories: number;
  maxBranches: number;
  maxTables: number;
  canUseTablesAndReservations: boolean;
  canUseThermalPrinter: boolean;
  canUseMultiPrinter: boolean;
  canUseChefFeatured: boolean;
  canUseEnterpriseAnalytics: boolean;
} {
  const access = getRestaurantAccessState(rest);
  if (rest.ownerId === 'system_showcase') {
    const ent = SUBSCRIPTION_PLANS.find((p) => p.id === 'enterprise')!;
    return {
      effectiveTier: 'enterprise',
      maxItems: ent.maxItems,
      maxCategories: ent.maxCategories,
      maxBranches: ent.maxBranches,
      maxTables: ent.maxTables,
      canUseTablesAndReservations: true,
      canUseThermalPrinter: true,
      canUseMultiPrinter: true,
      canUseChefFeatured: true,
      canUseEnterpriseAnalytics: true,
    };
  }
  if (access.isExpired) {
    return {
      effectiveTier: 'starter',
      maxItems: FREE_TRIAL_LIMITS.maxItems,
      maxCategories: FREE_TRIAL_LIMITS.maxCategories,
      maxBranches: 1,
      maxTables: 0,
      canUseTablesAndReservations: false,
      canUseThermalPrinter: false,
      canUseMultiPrinter: false,
      canUseChefFeatured: false,
      canUseEnterpriseAnalytics: false,
    };
  }
  if (access.isTrial) {
    return {
      effectiveTier: 'starter',
      maxItems: FREE_TRIAL_LIMITS.maxItems,
      maxCategories: FREE_TRIAL_LIMITS.maxCategories,
      maxBranches: FREE_TRIAL_LIMITS.maxBranches,
      maxTables: FREE_TRIAL_LIMITS.maxTables,
      canUseTablesAndReservations: true,
      canUseThermalPrinter: false,
      canUseMultiPrinter: false,
      canUseChefFeatured: true,
      canUseEnterpriseAnalytics: false,
    };
  }
  const effectiveTier: PlanId = rest.planId || 'starter';
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === effectiveTier) || SUBSCRIPTION_PLANS[0];
  const isEnterprise = effectiveTier === 'enterprise';
  return {
    effectiveTier,
    maxItems: isEnterprise ? -1 : plan.maxItems,
    maxCategories: isEnterprise ? -1 : plan.maxCategories,
    maxBranches: plan.maxBranches,
    maxTables: isEnterprise ? -1 : plan.maxTables,
    canUseTablesAndReservations: isEnterprise || plan.maxTables !== 0,
    canUseThermalPrinter: true,
    canUseMultiPrinter: effectiveTier === 'pro' || effectiveTier === 'enterprise',
    canUseChefFeatured: effectiveTier === 'pro' || effectiveTier === 'enterprise',
    canUseEnterpriseAnalytics: effectiveTier === 'enterprise',
  };
}


function sanitizeSupervisorPermissions(raw: unknown): SupervisorPermissions {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    manageMenu: obj.manageMenu !== false,
    manageOrders: obj.manageOrders !== false,
    cancelOrders: Boolean(obj.cancelOrders),
    manageTables: obj.manageTables !== false,
    managePrinters: obj.managePrinters !== false,
    manageSettings: Boolean(obj.manageSettings),
    manageWaiters: Boolean(obj.manageWaiters),
    viewStats: obj.viewStats !== false,
  };
}

function getMemberPermissions(
  db: DatabaseSchema,
  rest: Restaurant,
  userId: string
): SupervisorPermissions | null {
  if (rest.ownerId === userId) return { ...FULL_SUPERVISOR_PERMISSIONS };
  const sup = db.supervisors.find(
    (s) => s.restaurantId === rest.id && s.status === 'active' && s.userId === userId
  );
  if (!sup) return null;
  return sup.permissions
    ? {
        manageMenu: Boolean(sup.permissions.manageMenu),
        manageOrders: Boolean(sup.permissions.manageOrders),
        cancelOrders: Boolean(sup.permissions.cancelOrders),
        manageTables: Boolean(sup.permissions.manageTables),
        managePrinters: Boolean(sup.permissions.managePrinters),
        manageSettings: Boolean(sup.permissions.manageSettings),
        manageWaiters: Boolean(sup.permissions.manageWaiters),
        viewStats: Boolean(sup.permissions.viewStats),
      }
    : { ...FULL_SUPERVISOR_PERMISSIONS };
}

function hasRestaurantPermission(
  db: DatabaseSchema,
  rest: Restaurant,
  userId: string,
  perm: keyof SupervisorPermissions
): boolean {
  const perms = getMemberPermissions(db, rest, userId);
  return Boolean(perms && perms[perm]);
}

function canManageRestaurant(db: DatabaseSchema, rest: Restaurant, userId: string): boolean {
  if (rest.ownerId === userId) return true;
  const user = db.users.find((u) => u.id === userId);
  if (user && rest.ownerFirebaseUid) {
    if (user.firebaseUid && rest.ownerFirebaseUid === user.firebaseUid) return true;
    if (user.linkedFirebaseUids?.includes(rest.ownerFirebaseUid)) return true;
  }
  return db.supervisors.some(
    (s) => s.restaurantId === rest.id && s.status === 'active' && s.userId === userId
  );
}

function findUserByFirebaseIdentity(
  db: DatabaseSchema,
  firebaseUid: string | undefined,
  email: string
): StoredUser | undefined {
  const cleanEmail = email.trim().toLowerCase();
  if (firebaseUid) {
    const byUid = db.users.find(
      (u) => u.firebaseUid === firebaseUid || u.linkedFirebaseUids?.includes(firebaseUid)
    );
    if (byUid) return byUid;
  }
  return db.users.find((u) => u.email.trim().toLowerCase() === cleanEmail);
}

function relinkUserRestaurants(
  draft: DatabaseSchema,
  user: StoredUser,
  firebaseUid?: string
): number {
  const uidSet = new Set<string>();
  if (user.firebaseUid) uidSet.add(user.firebaseUid);
  if (firebaseUid) uidSet.add(firebaseUid);
  for (const linked of user.linkedFirebaseUids || []) {
    if (linked) uidSet.add(linked);
  }
  let count = 0;
  for (const r of draft.restaurants) {
    if (r.ownerId === 'system_showcase') continue;
    const matchesOwner =
      r.ownerId === user.id || (r.ownerFirebaseUid && uidSet.has(r.ownerFirebaseUid));
    if (matchesOwner) {
      r.ownerId = user.id;
      if (!r.ownerFirebaseUid && (firebaseUid || user.firebaseUid)) {
        r.ownerFirebaseUid = firebaseUid || user.firebaseUid;
      }
      count += 1;
    }
  }
  return count;
}

function activateSupervisorsForUser(
  draft: DatabaseSchema,
  user: { id: string; email: string }
): void {
  const cleanEmail = user.email.trim().toLowerCase();
  const now = new Date().toISOString();
  for (const sup of draft.supervisors) {
    if (sup.email.toLowerCase() === cleanEmail && (!sup.userId || sup.status === 'pending')) {
      sup.userId = user.id;
      sup.status = 'active';
      sup.acceptedAt = sup.acceptedAt || now;
    }
  }
}

async function syncExpiredReservations(): Promise<void> {
  const db = readDb();
  const nowMs = Date.now();
  const tablesToFree: string[] = [];

  for (const tbl of db.tables) {
    if (tbl.status !== 'reserved') continue;
    const tableReservations = db.reservations.filter(
      (r) => r.tableId === tbl.id && r.status !== 'cancelled'
    );
    if (tableReservations.length === 0) continue;

    const hasActiveUnexpired = tableReservations.some((r) => {
      if (!r.endsAt) return true;
      const endMs = new Date(r.endsAt).getTime();
      return !Number.isFinite(endMs) || endMs > nowMs;
    });

    if (!hasActiveUnexpired) {
      tablesToFree.push(tbl.id);
    }
  }

  if (tablesToFree.length === 0) return;
  const freeSet = new Set(tablesToFree);
  await mutateDb((draft) => {
    for (const tbl of draft.tables) {
      if (freeSet.has(tbl.id) && tbl.status === 'reserved') {
        tbl.status = 'available';
      }
    }
  });
}

function createStarterRestaurantData(
  ownerId: string,
  restaurantName: string,
  restaurantNameEn: string,
  phone = '',
  businessType: BusinessActivityType = 'restaurant',
  options?: { ownerFirebaseUid?: string; needsProfileSetup?: boolean }
): {
  restaurant: Restaurant;
  categories: MenuCategory[];
  items: MenuItem[];
  tables: RestaurantTable[];
} {
  const now = new Date().toISOString();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const restaurantId = `rest_${crypto.randomUUID().slice(0, 8)}`;
  const slug = slugifyRestaurant(restaurantNameEn || restaurantName || 'restaurant');
  const cleanPhone = sanitizeString(phone, 32);

  const restaurant: Restaurant = {
    id: restaurantId,
    ownerId,
    ownerFirebaseUid: options?.ownerFirebaseUid,
    needsProfileSetup: Boolean(options?.needsProfileSetup),
    slug,
    name: restaurantName.slice(0, 80),
    nameEn: (restaurantNameEn || restaurantName).slice(0, 80),
    businessType,
    tagline: 'تجربة ضيافة رقمية فاخرة',
    phone: cleanPhone,
    whatsappNumber: cleanPhone,
    currency: '$',
    accentTheme: 'gold',
    menuBgColor: '#090807',
    menuTextColor: '',
    menuPriceColor: '',
    menuDescColor: '',
    logoUrl: '/assets/aistudio/1795612252867_04bc7e00.jpg',
    coverImageUrl: '',
    socialLinks: {},
    workingHours: '',
    aboutText: '',
    address: '',
    allowDelivery: true,
    deliveryFee: 0,
    freeDelivery: true,
    allowPickup: true,
    allowDineIn: true,
    orderAcceptanceMode: 'manual',
    orderNumberMode: 'random',
    nextOrderSeq: 1,
    printerConfig: createDefaultPrinterConfig(),
    planId: 'enterprise',
    billingCycle: 'monthly',
    subscriptionStatus: 'trial',
    subscriptionExpiresAt: expires,
    viewsCount: 0,
    createdAt: now,
  };

  const catMains: MenuCategory = {
    id: `cat_${crypto.randomUUID().slice(0, 8)}`,
    restaurantId,
    name: 'الأطباق الرئيسية',
    nameEn: 'Main Courses',
    sortOrder: 1,
    createdAt: now,
  };

  const catDesserts: MenuCategory = {
    id: `cat_${crypto.randomUUID().slice(0, 8)}`,
    restaurantId,
    name: 'الحلويات والمشروبات',
    nameEn: 'Desserts & Drinks',
    sortOrder: 2,
    createdAt: now,
  };

  const starterItems: MenuItem[] = [
    {
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      categoryId: catMains.id,
      name: 'طبق الشيف الخاص بالزعفران',
      nameEn: 'Chef Saffron Signature',
      description: 'طبق محضر طازجاً يومياً بأجود المكونات والبهارات المختارة.',
      price: 28,
      discountPercent: 10,
      discountedPrice: 25.2,
      imageUrl: '/src/assets/images/dish_saffron_lamb_1795615468550.jpg',
      available: true,
      featured: true,
      spicy: false,
      vegetarian: false,
      isNew: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId,
      categoryId: catDesserts.id,
      name: 'كنافة بالفستق الحلبي',
      nameEn: 'Pistachio Kunafa',
      description: 'حلى شرقي مقرمش محشو بالقشطة والفستق الفاخر.',
      price: 14,
      discountPercent: 0,
      discountedPrice: 14,
      imageUrl: '/src/assets/images/dish_pistachio_kunafa_1795615469624.jpg',
      available: true,
      featured: false,
      spicy: false,
      vegetarian: true,
      isNew: false,
      sortOrder: 1,
      createdAt: now,
    },
  ];

  const tables = createStarterTablesForRestaurant(restaurantId);

  return { restaurant, categories: [catMains, catDesserts], items: starterItems, tables };
}

function getEffectivePayPalConfig(): {
  clientId: string;
  clientSecret: string;
  mode: 'sandbox' | 'live';
  detached: boolean;
} {
  const db = readDb();
  const envMode = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
  const mode = process.env.PAYPAL_MODE ? envMode : db.platformSettings.paypalMode;
  if (db.platformSettings.paypalDetached) {
    return { clientId: '', clientSecret: '', mode, detached: true };
  }
  const clientId = (process.env.PAYPAL_CLIENT_ID || db.platformSettings.paypalClientId || '').trim();
  const clientSecret = (process.env.PAYPAL_CLIENT_SECRET || '').trim();
  return { clientId, clientSecret, mode, detached: false };
}

function getEffectiveFirebaseConfig(): FirebaseWebConfig | null {
  const db = readDb();
  const saved = db.platformSettings.firebaseConfig;
  const apiKey = cleanEnvValue(
    process.env.FIREBASE_WEB_API_KEY ||
      process.env.VITE_FIREBASE_WEB_API_KEY ||
      process.env.FIREBASE_API_KEY ||
      process.env.VITE_FIREBASE_API_KEY ||
      saved?.apiKey
  );
  const projectId = cleanEnvValue(
    process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      saved?.projectId
  );
  const authDomain =
    cleanEnvValue(
      process.env.FIREBASE_AUTH_DOMAIN ||
        process.env.VITE_FIREBASE_AUTH_DOMAIN ||
        saved?.authDomain
    ) || (projectId ? `${projectId}.firebaseapp.com` : '');
  const storageBucket = cleanEnvValue(
    process.env.FIREBASE_STORAGE_BUCKET ||
      process.env.VITE_FIREBASE_STORAGE_BUCKET ||
      saved?.storageBucket
  );
  const messagingSenderId = cleanEnvValue(
    process.env.FIREBASE_MESSAGING_SENDER_ID ||
      process.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
      saved?.messagingSenderId
  );
  const appId = cleanEnvValue(
    process.env.FIREBASE_APP_ID ||
      process.env.VITE_FIREBASE_APP_ID ||
      saved?.appId
  );
  const measurementId = cleanEnvValue(
    process.env.FIREBASE_MEASUREMENT_ID ||
      process.env.VITE_FIREBASE_MEASUREMENT_ID ||
      saved?.measurementId
  );
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
    measurementId,
  };
}

interface ActiveFirebaseSession {
  firebaseUid: string;
  idToken: string;
  email: string;
  verifiedAtMs: number;
  expiresAtMs: number;
}

function decodeFirebaseJwtExpMs(idToken: string): number {
  try {
    const parts = idToken.split('.');
    if (parts.length < 2) return Date.now() + 55 * 60 * 1000;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as {
      exp?: number;
    };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 1_000_000_000) {
      return payload.exp * 1000;
    }
  } catch {
    // Fallback below
  }
  return Date.now() + 55 * 60 * 1000;
}

function isFirebaseTokenUsable(sess?: ActiveFirebaseSession | null): boolean {
  if (!sess?.idToken) return false;
  return Date.now() < sess.expiresAtMs - 15_000;
}

const activeFirebaseSessions = new Map<string, ActiveFirebaseSession>();
const ownerCloudSaveTimers = new Map<string, NodeJS.Timeout>();
const ownerCloudRetryTimers = new Map<string, NodeJS.Timeout>();
const ownerCloudRetryCounts = new Map<string, number>();
const inFlightUserCloudSaves = new Map<string, Promise<boolean>>();
const dirtyUserCloudSaves = new Set<string>();
let platformCloudSaveTimer: NodeJS.Timeout | null = null;
let platformCloudRetryTimer: NodeJS.Timeout | null = null;
let platformCloudRetryCount = 0;
let serverReady = false;

async function lookupFirebaseUserByIdToken(
  idToken: string,
  fbApiKey: string
): Promise<{
  localId: string;
  email: string;
  emailVerified?: boolean;
  displayName?: string;
  providerUserInfo?: { providerId?: string }[];
} | null> {
  if (!idToken || !fbApiKey) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: {
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        providerUserInfo?: { providerId?: string }[];
      }[];
    };
    const u = data.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      localId: u.localId,
      email: u.email,
      emailVerified: u.emailVerified,
      displayName: u.displayName,
      providerUserInfo: u.providerUserInfo,
    };
  } catch {
    return null;
  }
}

async function captureFirebaseHeaderSession(
  req: Request,
  userId?: string,
  expectedEmail?: string
): Promise<ActiveFirebaseSession | null> {
  const headerToken = sanitizeString(req.headers['x-firebase-id-token'], 4096);
  if (!headerToken) {
    return userId ? activeFirebaseSessions.get(userId) || null : null;
  }
  if (userId) {
    const existing = activeFirebaseSessions.get(userId);
    if (
      existing &&
      existing.idToken === headerToken &&
      isFirebaseTokenUsable(existing)
    ) {
      return existing;
    }
  }
  const fbCfg = getEffectiveFirebaseConfig();
  if (!fbCfg?.apiKey) return null;
  const fbUser = await lookupFirebaseUserByIdToken(headerToken, fbCfg.apiKey);
  if (!fbUser) return null;
  if (expectedEmail && fbUser.email.toLowerCase() !== expectedEmail.trim().toLowerCase()) {
    return null;
  }
  const sess: ActiveFirebaseSession = {
    firebaseUid: fbUser.localId,
    idToken: headerToken,
    email: fbUser.email.toLowerCase(),
    verifiedAtMs: Date.now(),
    expiresAtMs: decodeFirebaseJwtExpMs(headerToken),
  };
  if (userId) {
    activeFirebaseSessions.set(userId, sess);
    if (activeFirebaseSessions.size > 500) {
      const oldestKey = activeFirebaseSessions.keys().next().value;
      if (oldestKey) activeFirebaseSessions.delete(oldestKey);
    }
  }
  return sess;
}

function hasSyncTargetForUser(
  userId?: string,
  overrideUid?: string,
  overrideIdToken?: string
): boolean {
  const fbCfg = getEffectiveFirebaseConfig();
  if (hasFirestoreServiceAccount(fbCfg?.projectId)) return true;
  if (!userId || !fbCfg) return false;
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return false;
  const sess = activeFirebaseSessions.get(userId);
  const uid = overrideUid || user.firebaseUid || sess?.firebaseUid;
  const tok = overrideIdToken || (isFirebaseTokenUsable(sess) ? sess!.idToken : '');
  return Boolean(uid && tok);
}

function scheduleUserCloudRetry(userId: string): void {
  const attempts = ownerCloudRetryCounts.get(userId) || 0;
  if (attempts >= 3 || !hasSyncTargetForUser(userId)) {
    ownerCloudRetryCounts.delete(userId);
    return;
  }
  const prevRetry = ownerCloudRetryTimers.get(userId);
  if (prevRetry) clearTimeout(prevRetry);
  const delayMs = 1000 * Math.pow(3, attempts);
  ownerCloudRetryCounts.set(userId, attempts + 1);
  ownerCloudRetryTimers.set(
    userId,
    setTimeout(() => {
      ownerCloudRetryTimers.delete(userId);
      void persistUserCloudNow(userId).then((ok) => {
        if (ok) {
          ownerCloudRetryCounts.delete(userId);
        } else {
          scheduleUserCloudRetry(userId);
        }
      });
    }, delayMs)
  );
}

function schedulePlatformCloudRetry(): void {
  const fbCfg = getEffectiveFirebaseConfig();
  if (platformCloudRetryCount >= 3 || !hasFirestoreServiceAccount(fbCfg?.projectId)) {
    platformCloudRetryCount = 0;
    return;
  }
  if (platformCloudRetryTimer) clearTimeout(platformCloudRetryTimer);
  const delayMs = 1000 * Math.pow(3, platformCloudRetryCount);
  platformCloudRetryCount += 1;
  platformCloudRetryTimer = setTimeout(() => {
    platformCloudRetryTimer = null;
    void saveFullPlatformToFirestore(readDb(), getEffectiveFirebaseConfig()).then((ok) => {
      if (ok) {
        platformCloudRetryCount = 0;
      } else {
        schedulePlatformCloudRetry();
      }
    });
  }, delayMs);
}

async function executeUserCloudPersist(
  userId?: string,
  overrideUid?: string,
  overrideIdToken?: string
): Promise<boolean> {
  const db = readDb();
  const fbCfg = getEffectiveFirebaseConfig();
  let userOk = false;
  let userAttempted = false;
  if (userId && fbCfg) {
    const user = db.users.find((u) => u.id === userId);
    if (user) {
      const sess = activeFirebaseSessions.get(userId);
      const uid = overrideUid || user.firebaseUid || sess?.firebaseUid;
      const tok = overrideIdToken || (isFirebaseTokenUsable(sess) ? sess!.idToken : '');
      if (uid && tok) {
        userAttempted = true;
        const res = await saveUserWorkspaceToFirestore(uid, tok, fbCfg, db, user);
        userOk = res.ok;
      }
    }
  }
  if (hasFirestoreServiceAccount(fbCfg?.projectId)) {
    userAttempted = true;
    const fullOk = await saveFullPlatformToFirestore(db, fbCfg);
    userOk = userOk || fullOk;
  }
  if (userId && userAttempted) {
    if (userOk) {
      ownerCloudRetryCounts.delete(userId);
      const pendingRetry = ownerCloudRetryTimers.get(userId);
      if (pendingRetry) {
        clearTimeout(pendingRetry);
        ownerCloudRetryTimers.delete(userId);
      }
    } else {
      scheduleUserCloudRetry(userId);
    }
  }
  return userOk;
}

async function persistUserCloudNow(
  userId?: string,
  overrideUid?: string,
  overrideIdToken?: string
): Promise<boolean> {
  if (!userId) {
    return executeUserCloudPersist(undefined, overrideUid, overrideIdToken);
  }
  const existingFlight = inFlightUserCloudSaves.get(userId);
  if (existingFlight) {
    dirtyUserCloudSaves.add(userId);
    await existingFlight.catch(() => false);
    if (dirtyUserCloudSaves.delete(userId)) {
      return persistUserCloudNow(userId, overrideUid, overrideIdToken);
    }
    return true;
  }

  const runPromise = (async (): Promise<boolean> => {
    let ok = await executeUserCloudPersist(userId, overrideUid, overrideIdToken);
    while (dirtyUserCloudSaves.delete(userId)) {
      ok = await executeUserCloudPersist(userId, overrideUid, overrideIdToken);
    }
    return ok;
  })();

  inFlightUserCloudSaves.set(userId, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightUserCloudSaves.delete(userId);
  }
}

function scheduleCloudSyncForUser(userId?: string): void {
  const fbCfg = getEffectiveFirebaseConfig();
  if (userId) {
    ownerCloudRetryCounts.delete(userId);
    const prevRetry = ownerCloudRetryTimers.get(userId);
    if (prevRetry) {
      clearTimeout(prevRetry);
      ownerCloudRetryTimers.delete(userId);
    }
    const prev = ownerCloudSaveTimers.get(userId);
    if (prev) clearTimeout(prev);
    ownerCloudSaveTimers.set(
      userId,
      setTimeout(() => {
        ownerCloudSaveTimers.delete(userId);
        void persistUserCloudNow(userId);
      }, 150)
    );
  }
  if (hasFirestoreServiceAccount(fbCfg?.projectId)) {
    platformCloudRetryCount = 0;
    if (platformCloudRetryTimer) {
      clearTimeout(platformCloudRetryTimer);
      platformCloudRetryTimer = null;
    }
    if (platformCloudSaveTimer) clearTimeout(platformCloudSaveTimer);
    platformCloudSaveTimer = setTimeout(() => {
      platformCloudSaveTimer = null;
      void saveFullPlatformToFirestore(readDb(), getEffectiveFirebaseConfig()).then((ok) => {
        if (!ok) {
          schedulePlatformCloudRetry();
        }
      });
    }, 300);
  }
}

async function awaitCloudSyncBounded(
  userId?: string,
  timeoutMs = 4500,
  overrideUid?: string,
  overrideIdToken?: string
): Promise<void> {
  try {
    await Promise.race([
      persistUserCloudNow(userId, overrideUid, overrideIdToken),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Cloud save continues in background if slower than timeout
  }
}

async function getPayPalAccessToken(
  clientId: string,
  clientSecret: string,
  mode: 'sandbox' | 'live'
): Promise<string> {
  const base = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) {
    throw new Error('PayPal authentication failed');
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Missing PayPal access token');
  }
  return data.access_token;
}

async function startServer(): Promise<void> {
  // Initialize local DB immediately so port binding & /api/health never block on slow network I/O
  const bootDb = readDb();
  if (extractInlineImagesInDb(bootDb).changed) {
    await mutateDb((draft) => {
      extractInlineImagesInDb(draft);
    });
  }
  const bootFbCfg = getEffectiveFirebaseConfig();
  const initialHydrationPromise = (async () => {
    if (hasFirestoreServiceAccount(bootFbCfg?.projectId)) {
      try {
        const cloudDb = await loadFullPlatformFromFirestore(bootFbCfg);
        if (cloudDb) {
          const hydrated = hydrateDbFromCloud(cloudDb);
          if (extractInlineImagesInDb(hydrated).changed) {
            await mutateDb((draft) => {
              extractInlineImagesInDb(draft);
            });
          }
        }
      } catch {
        // Fall back safely to local disk store
      }
    }
    serverReady = true;
  })();

  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '24mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );
  app.use('/api', async (req, res, next) => {
    if (!req.path.startsWith('/travio-logo-video') && !req.path.startsWith('/media/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    if (req.path === '/health' || serverReady) {
      next();
      return;
    }
    await Promise.race([
      initialHydrationPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 4500)),
    ]);
    next();
  });

  // Health check endpoint for custom domains & Render readiness probes
  app.get('/api/health', (_req, res) => {
    const fbCfg = getEffectiveFirebaseConfig();
    res.json({
      ok: true,
      ready: serverReady,
      service: 'menu-plus',
      sessionSecretConfigured: Boolean(
        process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
      ),
      firebaseConfigured: Boolean(fbCfg),
      serviceAccountConfigured: hasFirestoreServiceAccount(fbCfg?.projectId),
      firestoreSync: getFirestoreSyncStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // Public platform config (safe fields only — zero secrets)
  app.get('/api/public/config', (_req, res) => {
    const db = readDb();
    const s = db.platformSettings;
    const { clientId, clientSecret, mode } = getEffectivePayPalConfig();
    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || s.googleClientId || '').trim();
    const mapsDetached = Boolean(s.mapsDetached);
    const googleMapsApiKey = mapsDetached
      ? ''
      : (
          process.env.VITE_GOOGLE_MAPS_API_KEY ||
          process.env.GOOGLE_MAPS_API_KEY ||
          ''
        ).trim();
    const firebaseCfg = getEffectiveFirebaseConfig();

    const payload: PublicPlatformConfig = {
      whatsappChannelUrl: s.whatsappChannelUrl,
      supportWhatsAppNumber: s.supportWhatsAppNumber || '971551608801',
      instagramUrl: s.instagramUrl,
      facebookUrl: s.facebookUrl || '',
      tiktokUrl: s.tiktokUrl || '',
      paypalClientId: clientId,
      paypalMode: mode,
      paypalSecretConfigured: Boolean(clientId && clientSecret),
      paypalDetached: Boolean(s.paypalDetached),
      mapsDetached,
      googleClientId,
      googleMapsApiKey,
      firebaseConfigured: Boolean(firebaseCfg),
      firebaseConfigPreview: firebaseCfg,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      needsAdminClaim: !envPasscodeActive && !s.adminPasscodeHash,
      envPasscodeActive,
    };
    res.json(payload);
  });

  // Server-side proxy for Geocoding v4 (avoids CF1 browser CORS block)
  app.get('/api/public/maps/reverse-geocode', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const langCode = req.query.lang === 'en' ? 'en' : 'ar';
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'إحداثيات الموقع غير صالحة.' });
      return;
    }

    const db = readDb();
    const apiKey = db.platformSettings.mapsDetached
      ? ''
      : (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
    if (apiKey) {
      try {
        const gUrl = new URL('https://geocode.googleapis.com/v4/geocode/location');
        gUrl.searchParams.set('location.latitude', String(lat));
        gUrl.searchParams.set('location.longitude', String(lng));
        gUrl.searchParams.set('languageCode', langCode);

        const gRes = await fetch(gUrl.toString(), {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
          },
        });

        const gData = (await gRes.json().catch(() => ({}))) as {
          results?: Array<{ formattedAddress?: string; placeId?: string }>;
          error?: { status?: string };
        };

        if (gRes.status === 429 || gData.error?.status === 'RESOURCE_EXHAUSTED') {
          res.status(429).json({
            error: 'Google Maps Geocoding quota reached',
            quotaExceeded: true,
          });
          return;
        }

        const first = gData.results?.[0];
        if (gRes.ok && first?.formattedAddress) {
          res.json({
            address: first.formattedAddress,
            placeId: first.placeId || '',
            source: 'google',
          });
          return;
        }
      } catch {
        // Fall through to Nominatim fallback below
      }
    }

    try {
      const nomResp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}&accept-language=${langCode}`,
        {
          headers: { 'User-Agent': 'MenuPlus/1.0' },
        }
      );
      if (nomResp.ok) {
        const data = (await nomResp.json()) as {
          display_name?: string;
          address?: {
            road?: string;
            neighbourhood?: string;
            suburb?: string;
            city?: string;
            town?: string;
          };
        };
        const parts = [
          data.address?.road,
          data.address?.neighbourhood || data.address?.suburb,
          data.address?.city || data.address?.town,
        ].filter(Boolean);
        const label =
          parts.length > 0
            ? parts.join('، ')
            : data.display_name?.split(',').slice(0, 3).join('، ') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        res.json({ address: label, source: 'nominatim' });
        return;
      }
    } catch {
      // Fallback to raw coords
    }

    res.json({ address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, source: 'coords' });
  });

  // Server-side text address search proxy
  app.get('/api/public/maps/geocode-text', async (req, res) => {
    const query = sanitizeString(req.query.q, 200);
    const langCode = req.query.lang === 'en' ? 'en' : 'ar';
    if (!query) {
      res.status(400).json({ error: 'أدخل اسم الحي أو الشارع للبحث.' });
      return;
    }

    const db = readDb();
    const apiKey = db.platformSettings.mapsDetached
      ? ''
      : (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
    if (apiKey) {
      try {
        const gUrl = new URL('https://geocode.googleapis.com/v4/geocode/address');
        gUrl.searchParams.set('address.addressLines', query);
        gUrl.searchParams.set('languageCode', langCode);

        const gRes = await fetch(gUrl.toString(), {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'results.formattedAddress,results.location',
            'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
          },
        });
        const gData = (await gRes.json().catch(() => ({}))) as {
          results?: Array<{
            formattedAddress?: string;
            location?: { latitude?: number; longitude?: number };
          }>;
          error?: { status?: string };
        };
        if (gRes.status === 429 || gData.error?.status === 'RESOURCE_EXHAUSTED') {
          res.status(429).json({ error: 'Google Maps Geocoding quota reached', quotaExceeded: true });
          return;
        }
        const validResults = (gData.results || [])
          .filter(
            (r) =>
              typeof r?.location?.latitude === 'number' &&
              typeof r?.location?.longitude === 'number'
          )
          .slice(0, 5)
          .map((r) => ({
            lat: r.location!.latitude!,
            lng: r.location!.longitude!,
            address: r.formattedAddress || query,
          }));
        const first = validResults[0];
        if (gRes.ok && first) {
          res.json({
            lat: first.lat,
            lng: first.lng,
            address: first.address,
            suggestions: validResults,
            source: 'google',
          });
          return;
        }
      } catch {
        // Fall through to Nominatim
      }
    }

    try {
      const nomResp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(
          query
        )}&accept-language=${langCode}`,
        { headers: { 'User-Agent': 'MenuPlus/1.0' } }
      );
      if (nomResp.ok) {
        const arr = (await nomResp.json()) as Array<{
          lat?: string;
          lon?: string;
          display_name?: string;
        }>;
        const suggestions = (arr || [])
          .map((item) => {
            const lat = Number(item?.lat);
            const lng = Number(item?.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            return {
              lat,
              lng,
              address: item?.display_name?.split(',').slice(0, 4).join('، ') || query,
            };
          })
          .filter((x): x is { lat: number; lng: number; address: string } => Boolean(x));
        const first = suggestions[0];
        if (first) {
          res.json({
            lat: first.lat,
            lng: first.lng,
            address: first.address,
            suggestions,
            source: 'nominatim',
          });
          return;
        }
      }
    } catch {
      // Fall through
    }

    res.status(404).json({ error: 'لم يتم العثور على العنوان.' });
  });

  // IP-based coarse location fallback when browser GPS is unavailable (uses real public client IP only, never server IP or hardcoded city)
  app.get('/api/public/maps/ip-locate', async (req, res) => {
    const langCode = req.query.lang === 'en' ? 'en' : 'ar';
    const rawCandidates = [
      String(req.headers['cf-connecting-ip'] || ''),
      String(req.headers['x-forwarded-for'] || '').split(',')[0],
      String(req.headers['x-real-ip'] || ''),
      String(req.headers['fastly-client-ip'] || ''),
      String(req.ip || ''),
    ]
      .map((s) => s.trim().replace(/^::ffff:/i, ''))
      .filter(Boolean);

    const isPrivateOrLoopback = (ip: string): boolean =>
      !ip ||
      ip === '127.0.0.1' ||
      ip === '::1' ||
      ip.startsWith('10.') ||
      ip.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
      ip.toLowerCase().startsWith('fc') ||
      ip.toLowerCase().startsWith('fd') ||
      ip.toLowerCase().startsWith('fe80:');

    const publicClientIp = rawCandidates.find((ip) => !isPrivateOrLoopback(ip));
    if (!publicClientIp) {
      res.json({ available: false, reason: 'private_ip' });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const resp = await fetch(`https://ipwho.is/${encodeURIComponent(publicClientIp)}`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as {
          success?: boolean;
          latitude?: number;
          longitude?: number;
          city?: string;
          region?: string;
          country?: string;
        };
        if (data.success && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          const area = [data.city, data.region, data.country].filter(Boolean).join('، ');
          res.json({
            available: true,
            lat: data.latitude,
            lng: data.longitude,
            address: area || (langCode === 'en' ? 'Current approximate city' : 'موقعك التقريبي الحالي'),
            approximate: true,
            source: 'ip',
          });
          return;
        }
      }
    } catch {
      // Do not substitute server IP or hardcoded city coordinates
    }

    res.json({ available: false, reason: 'lookup_failed' });
  });

  // Permanent content-addressed image delivery (local disk + LRU cache + transparent cloud restore)
  app.get('/api/media/:mediaId', async (req, res) => {
    const mediaId = typeof req.params.mediaId === 'string' ? req.params.mediaId.trim() : '';
    if (!isValidMediaId(mediaId)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }

    let entry = readMediaFromDiskOrCache(mediaId);
    if (!entry) {
      // Check if an active owner Firebase session in RAM holds the workspace chunk hint
      let hintUid: string | undefined;
      let hintToken: string | undefined;
      const db = readDb();
      const targetUrl = `/api/media/${mediaId}`;
      const ownerItem = db.menuItems.find(
        (it) => it.imageUrl === targetUrl || it.imageUrls?.includes(targetUrl)
      );
      const ownerRest = ownerItem
        ? db.restaurants.find((r) => r.id === ownerItem.restaurantId)
        : db.restaurants.find((r) => r.logoUrl === targetUrl || r.coverImageUrl === targetUrl);
      if (ownerRest) {
        const ownerSess = activeFirebaseSessions.get(ownerRest.ownerId);
        hintUid = ownerRest.ownerFirebaseUid || ownerSess?.firebaseUid;
        if (ownerSess && isFirebaseTokenUsable(ownerSess)) {
          hintToken = ownerSess.idToken;
        }
      }
      entry = await loadMediaFromFirestore(mediaId, {
        fbCfg: getEffectiveFirebaseConfig(),
        hintUid,
        hintToken,
      });
    }

    if (!entry) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(entry.buffer);
  });

  // Authenticated permanent media upload (persists binary on disk + immediately syncs to Firestore)
  app.post('/api/media/upload', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const db = readDb();
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    let targetOwnerId = req.auth!.sub;
    if (restaurantId) {
      const rest = db.restaurants.find(
        (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
      );
      if (!rest) {
        res.status(403).json({ error: 'غير مصرح لك برفع صور لهذا المطعم.' });
        return;
      }
      if (getRestaurantAccessState(rest).isExpired) {
        res.status(402).json({
          error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لحفظ ورفع الصور.',
        });
        return;
      }
      targetOwnerId = rest.ownerId;
    }

    const rawList: string[] = [];
    if (Array.isArray(req.body?.images)) {
      for (const entry of req.body.images.slice(0, 12)) {
        if (typeof entry === 'string' && entry.trim()) rawList.push(entry.trim());
      }
    } else if (typeof req.body?.dataUrl === 'string' && req.body.dataUrl.trim()) {
      rawList.push(req.body.dataUrl.trim());
    }

    if (rawList.length === 0) {
      res.status(400).json({ error: 'لم يتم إرسال صور صالحة للرفع.' });
      return;
    }

    const urls: string[] = [];
    const mediaIds: string[] = [];
    for (const rawDataUrl of rawList) {
      const saved = persistDataUrlToMedia(rawDataUrl);
      if (saved) {
        urls.push(saved.url);
        mediaIds.push(saved.mediaId);
      }
    }

    if (urls.length === 0) {
      res.status(400).json({ error: 'صيغة الصورة غير مدعومة أو حجمها يتجاوز الحد المسموح.' });
      return;
    }

    const fbCfg = getEffectiveFirebaseConfig();
    const ownerUser = db.users.find((u) => u.id === targetOwnerId);
    const ownerSess = activeFirebaseSessions.get(targetOwnerId);
    const syncUid =
      (targetOwnerId === req.auth!.sub ? fbSess?.firebaseUid : undefined) ||
      ownerUser?.firebaseUid ||
      ownerSess?.firebaseUid;
    const syncToken =
      (targetOwnerId === req.auth!.sub ? fbSess?.idToken : undefined) ||
      (isFirebaseTokenUsable(ownerSess) ? ownerSess!.idToken : undefined);

    if (fbCfg) {
      await Promise.race([
        syncMediaIdsToFirestore(mediaIds, {
          firebaseUid: syncUid,
          idToken: syncToken,
          fbCfg,
        }).catch(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, 4500)),
      ]);
    }

    res.status(201).json({ urls, mediaIds });
  });

  // Public menu by slug (for QR code scans & live demo)
  app.get('/api/public/menu/:slug', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    if (!slug) {
      res.status(400).json({ error: 'معرف المنيو غير صالح.' });
      return;
    }

    await syncExpiredReservations();
    let db = readDb();
    let target = db.restaurants.find((r) => r.slug === slug);
    if (!target) {
      const cloudPub = await loadPublicMenuFromFirestore(slug, getEffectiveFirebaseConfig());
      if (cloudPub) {
        await mutateDb((draft) => {
          mergePublicMenuSnapshotIntoDb(draft, cloudPub);
        });
        db = readDb();
        target = db.restaurants.find((r) => r.slug === slug);
      }
    }
    if (!target) {
      res.status(404).json({ error: 'لم يتم العثور على هذا المنيو.' });
      return;
    }

    await mutateDb((draft) => {
      const found = draft.restaurants.find((r) => r.id === target.id);
      if (found) found.viewsCount += 1;
    });

    await Promise.race([
      backfillRestaurantMenuTranslations(target.id, readDb(), mutateDb, 24).catch(() => false),
      new Promise<void>((resolve) => setTimeout(resolve, 2600)),
    ]);

    const latestDb = readDb();
    const rawRestaurant = latestDb.restaurants.find((r) => r.id === target.id)!;
    const access = getRestaurantAccessState(rawRestaurant);
    const restaurant: Restaurant = {
      ...rawRestaurant,
      orderCancellationCode: undefined,
      printerPairingToken: undefined,
      kitchenDepartments: undefined,
      posConfig: undefined,
      kycProfile: undefined,
      subscriptionStatus: access.effectiveStatus,
    };
    const allItems = latestDb.menuItems.filter((i) => i.restaurantId === restaurant.id && i.available);
    const allCategories = latestDb.categories
      .filter((c) => c.restaurantId === restaurant.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.createdAt.localeCompare(b.createdAt));
    const caps = getRestaurantPlanCapabilities(rawRestaurant);
    const categories =
      caps.maxCategories !== -1 ? allCategories.slice(0, caps.maxCategories) : allCategories;
    const visibleCatRank = new Map(categories.map((c, idx) => [c.id, idx]));
    const itemsInVisibleCats = allItems
      .filter((i) => visibleCatRank.has(i.categoryId))
      .sort((a, b) => {
        const rankDiff =
          (visibleCatRank.get(a.categoryId) ?? 999) - (visibleCatRank.get(b.categoryId) ?? 999);
        if (rankDiff !== 0) return rankDiff;
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
    const items = caps.maxItems !== -1 ? itemsInVisibleCats.slice(0, caps.maxItems) : itemsInVisibleCats;
    const hiddenCategoriesCount = Math.max(0, allCategories.length - categories.length);
    const hiddenItemsCount = Math.max(0, allItems.length - items.length);
    const activeResByTableId = new Map<string, { endsAt: string; time?: string; endTime?: string }>();
    for (const rsv of latestDb.reservations) {
      if (
        rsv.restaurantId === restaurant.id &&
        (rsv.status === 'pending' || rsv.status === 'confirmed') &&
        rsv.endsAt
      ) {
        activeResByTableId.set(rsv.tableId, {
          endsAt: rsv.endsAt,
          time: rsv.time,
          endTime: rsv.endTime,
        });
      }
    }
    const tables =
      access.isExpired || !caps.canUseTablesAndReservations
        ? []
        : latestDb.tables
            .filter((t) => t.restaurantId === restaurant.id)
            .map((t) => {
              const activeInfo = t.status !== 'available' ? activeResByTableId.get(t.id) : undefined;
              return {
                ...t,
                activeReservationEndsAt: activeInfo?.endsAt,
                activeReservationTime: activeInfo?.time,
                activeReservationEndTime: activeInfo?.endTime,
              };
            });

    const reviews = latestDb.reviews
      .filter((rv) => rv.restaurantId === restaurant.id && rv.visible !== false)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 40);
    const foodFaqs = latestDb.foodFaqs
      .filter((fq) => fq.restaurantId === restaurant.id && fq.visible !== false && fq.answered)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 40);

    res.json({
      restaurant,
      categories,
      items,
      tables,
      reviews,
      foodFaqs,
      menuLimited: access.isExpired,
      hiddenCategoriesCount,
      hiddenItemsCount,
    });
  });

  // Public customer review submission (appears immediately at menu bottom & in restaurant dashboard)
  app.post('/api/public/menu/:slug/reviews', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (getRestaurantAccessState(restaurant).isExpired) {
      res.status(402).json({
        error: 'انتهى اشتراك هذا المطعم مؤقتاً، تقييمات العملاء متوقفة لحين التجديد.',
      });
      return;
    }
    if (restaurant.allowCustomerReviews === false) {
      res.status(403).json({ error: 'تقييم العملاء متوقف مؤقتاً لهذا المطعم.' });
      return;
    }

    const customerName = sanitizeString(req.body?.customerName, 80);
    const comment = sanitizeString(req.body?.comment, 500);
    const rawRating = Number(req.body?.rating);
    const rating = Number.isFinite(rawRating) ? Math.round(rawRating) : 0;

    if (customerName.length < 2 || /^\d+$/.test(customerName)) {
      res.status(400).json({ error: 'يرجى إدخال اسمك بشكل صحيح.' });
      return;
    }
    if (rating < 1 || rating > 5) {
      res.status(400).json({ error: 'يرجى اختيار تقييم من 1 إلى 5 نجوم.' });
      return;
    }
    if (comment.length < 3) {
      res.status(400).json({ error: 'يرجى كتابة تعليق أو تقييم مختصر عن تجربتك.' });
      return;
    }

    const now = new Date().toISOString();
    const review: CustomerReview = {
      id: `rev_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: restaurant.id,
      customerName,
      rating,
      comment,
      visible: true,
      createdAt: now,
    };

    await mutateDb((draft) => {
      draft.reviews.push(review);
      draft.notifications.push({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: restaurant.id,
        type: 'review',
        title: `تقييم عميل جديد (${rating}★) من ${customerName}`,
        message: comment.slice(0, 140),
        read: false,
        refId: review.id,
        createdAt: now,
      });
    });

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.status(201).json({ review });
  });

  // Public customer food question submission (appears in restaurant dashboard for owner/team reply)
  app.post('/api/public/menu/:slug/questions', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (getRestaurantAccessState(restaurant).isExpired) {
      res.status(402).json({
        error: 'انتهى اشتراك هذا المطعم مؤقتاً، استقبال أسئلة العملاء متوقف لحين التجديد.',
      });
      return;
    }
    if (restaurant.allowFoodQuestions === false) {
      res.status(403).json({ error: 'استقبال أسئلة العملاء حول الأكل متوقف مؤقتاً لهذا المطعم.' });
      return;
    }

    const customerName = sanitizeString(req.body?.customerName, 80);
    const question = sanitizeString(req.body?.question, 300);

    if (customerName.length < 2 || /^\d+$/.test(customerName)) {
      res.status(400).json({ error: 'يرجى إدخال اسمك بشكل صحيح.' });
      return;
    }
    if (question.length < 4) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك حول الأكل أو المكونات بشكل واضح.' });
      return;
    }

    const now = new Date().toISOString();
    const faqItem: FoodFaqItem = {
      id: `faq_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: restaurant.id,
      customerName,
      question,
      answer: '',
      source: 'customer',
      answered: false,
      visible: true,
      createdAt: now,
    };

    await mutateDb((draft) => {
      draft.foodFaqs.push(faqItem);
      draft.notifications.push({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: restaurant.id,
        type: 'question',
        title: `سؤال عميل حول الأكل من ${customerName}`,
        message: question.slice(0, 140),
        read: false,
        refId: faqItem.id,
        createdAt: now,
      });
    });

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.status(201).json({ faqItem });
  });

  // Public customer order submission (server calculates exact item prices & discounts)
  app.post('/api/public/menu/:slug/orders', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (getRestaurantAccessState(restaurant).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية لهذا المطعم، الطلبات متوقفة مؤقتاً حتى تجديد الاشتراك.' });
      return;
    }

    const fulfillmentTypeRaw = req.body?.fulfillmentType;
    const fulfillmentType: FulfillmentType | null =
      fulfillmentTypeRaw === 'pickup' ||
      fulfillmentTypeRaw === 'delivery' ||
      fulfillmentTypeRaw === 'dine_in'
        ? fulfillmentTypeRaw
        : null;
    if (!fulfillmentType) {
      res.status(400).json({ error: 'يرجى اختيار نوع استلام الطلب.' });
      return;
    }

    const customerName = sanitizeString(req.body?.customerName, 80);
    const customerPhone = sanitizeString(req.body?.customerPhone, 32);
    const tableNumber = sanitizeString(req.body?.tableNumber, 20);
    const deliveryLocation = sanitizeString(req.body?.deliveryLocation, 240);
    const buildingName = sanitizeString(req.body?.buildingName, 140);
    const floorNumber = sanitizeString(req.body?.floorNumber, 40);
    const apartmentNumber = sanitizeString(req.body?.apartmentNumber, 40);
    const paymentMethod = req.body?.paymentMethod === 'card_pos' ? 'card_pos' : 'cash';
    const deliveryNotes = sanitizeString(req.body?.deliveryNotes, 240);

    const rawLat = Number(req.body?.deliveryLat);
    const rawLng = Number(req.body?.deliveryLng);
    const hasGps =
      fulfillmentType === 'delivery' &&
      req.body?.deliveryLat !== undefined &&
      req.body?.deliveryLng !== undefined &&
      req.body?.deliveryLat !== null &&
      req.body?.deliveryLng !== null &&
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLng >= -180 &&
      rawLng <= 180;
    const deliveryLat = hasGps ? Number(rawLat.toFixed(6)) : undefined;
    const deliveryLng = hasGps ? Number(rawLng.toFixed(6)) : undefined;
    const deliveryMapUrl =
      deliveryLat !== undefined && deliveryLng !== undefined
        ? `https://www.google.com/maps?q=${deliveryLat},${deliveryLng}`
        : undefined;

    if (customerName.length < 2 || customerPhone.length < 5) {
      res.status(400).json({ error: 'يرجى إدخال الاسم ورقم الهاتف بشكل صحيح.' });
      return;
    }
    if (fulfillmentType === 'delivery' && ((!deliveryLocation && !hasGps) || !buildingName)) {
      res.status(400).json({ error: 'يرجى إدخال الموقع (أو تحديده عبر الخريطة) واسم أو رقم البناء للتوصيل.' });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0 || rawItems.length > 50) {
      res.status(400).json({ error: 'سلة الطلب فارغة أو غير صالحة.' });
      return;
    }

    const snapshots: OrderItemSnapshot[] = [];
    let subtotal = 0;
    let totalDiscount = 0;

    for (const entry of rawItems) {
      const itemId = sanitizeString(entry?.itemId, 60);
      const qty = Math.floor(Number(entry?.quantity));
      if (!itemId || !Number.isFinite(qty) || qty < 1 || qty > 99) continue;

      const menuItem = db.menuItems.find(
        (i) => i.id === itemId && i.restaurantId === restaurant.id && i.available
      );
      if (!menuItem) continue;

      const lineOriginal = Number((menuItem.price * qty).toFixed(2));
      const lineFinal = Number((menuItem.discountedPrice * qty).toFixed(2));
      subtotal += lineOriginal;
      totalDiscount += Number((lineOriginal - lineFinal).toFixed(2));

      const menuCat = db.categories.find(
        (c) => c.id === menuItem.categoryId && c.restaurantId === restaurant.id
      );

      snapshots.push({
        itemId: menuItem.id,
        categoryId: menuItem.categoryId,
        kitchenDepartmentId: menuItem.kitchenDepartmentId || menuCat?.kitchenDepartmentId || undefined,
        name: menuItem.name,
        nameEn: menuItem.nameEn,
        quantity: qty,
        unitPrice: menuItem.price,
        discountPercent: menuItem.discountPercent,
        finalUnitPrice: menuItem.discountedPrice,
        lineTotal: lineFinal,
      });
    }

    if (snapshots.length === 0) {
      res.status(400).json({ error: 'لا توجد أصناف متاحة صالحة في الطلب.' });
      return;
    }

    const configuredDeliveryFee =
      typeof restaurant.deliveryFee === 'number' &&
      Number.isFinite(restaurant.deliveryFee) &&
      restaurant.deliveryFee > 0
        ? Number(restaurant.deliveryFee.toFixed(2))
        : 0;
    const deliveryFee =
      fulfillmentType === 'delivery' && !restaurant.freeDelivery && configuredDeliveryFee > 0
        ? configuredDeliveryFee
        : 0;
    const grandTotal = Number((subtotal - totalDiscount + deliveryFee).toFixed(2));
    const now = new Date().toISOString();
    const isAutoAccept = restaurant.orderAcceptanceMode === 'auto';

    const order = await mutateDb((draft) => {
      const restDraft = draft.restaurants.find((r) => r.id === restaurant.id)!;
      const orderNumber = allocateRestaurantOrderNumber(draft.orders, restDraft);
      const invoiceNumber = generateInvoiceNumber(restDraft, { orderNumber } as CustomerOrder);

      const newOrder: CustomerOrder = {
        id: `ord_${crypto.randomUUID().slice(0, 10)}`,
        orderNumber,
        invoiceNumber,
        restaurantId: restaurant.id,
        fulfillmentType,
        status: isAutoAccept ? 'accepted' : 'pending',
        customerName,
        customerPhone,
        tableNumber: fulfillmentType === 'dine_in' ? tableNumber || '01' : undefined,
        deliveryLocation:
          fulfillmentType === 'delivery'
            ? deliveryLocation || (deliveryLat !== undefined ? `${deliveryLat}, ${deliveryLng}` : undefined)
            : undefined,
        buildingName: fulfillmentType === 'delivery' ? buildingName : undefined,
        floorNumber: fulfillmentType === 'delivery' && floorNumber ? floorNumber : undefined,
        apartmentNumber: fulfillmentType === 'delivery' && apartmentNumber ? apartmentNumber : undefined,
        paymentMethod,
        deliveryLat,
        deliveryLng,
        deliveryMapUrl,
        deliveryNotes: deliveryNotes || undefined,
        items: snapshots,
        subtotal: Number(subtotal.toFixed(2)),
        totalDiscount: Number(totalDiscount.toFixed(2)),
        deliveryFee,
        grandTotal,
        currency: restaurant.currency,
        acceptedAt: isAutoAccept ? now : undefined,
        driverName: fulfillmentType === 'delivery' ? restaurant.defaultDriverName || undefined : undefined,
        driverPhone: fulfillmentType === 'delivery' ? restaurant.defaultDriverPhone || undefined : undefined,
        estimatedMinutes: fulfillmentType === 'delivery' ? 30 : undefined,
        reminderCount: 0,
        createdAt: now,
      };

      const typeLabel =
        fulfillmentType === 'delivery'
          ? 'توصيل'
          : fulfillmentType === 'pickup'
          ? 'استلام من المطعم'
          : `طاولة ${newOrder.tableNumber}`;

      const notification: RestaurantNotification = {
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: restaurant.id,
        type: 'order',
        title: isAutoAccept
          ? `طلب مقبول تلقائياً #${orderNumber} (${typeLabel})`
          : `طلب بانتظار القبول #${orderNumber} (${typeLabel})`,
        message: `العميل ${customerName} (${customerPhone}) — الإجمالي ${restaurant.currency}${grandTotal.toFixed(2)}`,
        read: false,
        refId: newOrder.id,
        createdAt: now,
      };

      draft.orders.push(newOrder);
      draft.notifications.push(notification);
      queueAutoPrintJobsForOrder(draft, restaurant, newOrder, 'on_create');
      queueKitchenDepartmentPrintJobs(draft, restaurant, newOrder, {
        mode: 'auto',
        event: 'on_create',
      });
      if (isAutoAccept) {
        queueAutoPrintJobsForOrder(draft, restaurant, newOrder, 'on_accept');
        queueKitchenDepartmentPrintJobs(draft, restaurant, newOrder, {
          mode: 'auto',
          event: 'on_accept',
        });
      }
      return newOrder;
    });

    void dispatchPosWebhookForOrder({
      restaurantId: restaurant.id,
      order,
      eventType: isAutoAccept ? 'order.confirmed' : 'order.created',
    })
      .then(() => {
        if (isAutoAccept) {
          return dispatchPosWebhookForOrder({
            restaurantId: restaurant.id,
            order,
            eventType: 'invoice.issued',
          });
        }
        return null;
      })
      .catch(() => undefined);

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.status(201).json({ order });
  });

  // Public customer live order status & full delivery tracking snapshot
  app.get('/api/public/menu/:slug/orders/:orderId', (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const orderId = sanitizeString(req.params.orderId, 60);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    const order = db.orders.find((o) => o.id === orderId && o.restaurantId === restaurant.id);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    res.json({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      order,
      restaurantMeta: {
        name: restaurant.name,
        phone: restaurant.phone,
        whatsappNumber: restaurant.whatsappNumber || restaurant.phone,
        email: restaurant.email || '',
        address: restaurant.address || '',
        locationLat: restaurant.locationLat,
        locationLng: restaurant.locationLng,
        googleMapsUrl: restaurant.googleMapsUrl || '',
      },
    });
  });

  // Public customer order lookup by orderNumber + required matching phone (privacy-protected)
  app.get('/api/public/menu/:slug/orders-lookup', (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const rawOrderNum = sanitizeString(req.query?.orderNumber, 24).replace(/^#/, '').trim().toUpperCase();
    const phone = sanitizeString(req.query?.phone, 32);

    if (!rawOrderNum || normalizeDigits(phone).length < 5) {
      res.status(400).json({
        error: 'يرجى إدخال رقم الطلب ورقم الهاتف المسجل في الطلب لحماية خصوصيتك.',
      });
      return;
    }

    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }

    const matches = db.orders
      .filter(
        (o) =>
          o.restaurantId === restaurant.id &&
          o.orderNumber.replace(/^#/, '').trim().toUpperCase() === rawOrderNum
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const order = matches.find((o) => phonesMatch(o.customerPhone, phone)) || null;
    if (!order) {
      res.status(404).json({
        error: 'لم يتم العثور على طلب يطابق رقم الطلب ورقم الهاتف المدخلين.',
      });
      return;
    }

    res.json({ order });
  });

  // Shared Driver Portal: list delivery orders for courier page (/?driver=<slug>)
  app.get('/api/public/driver/:slug/orders', (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    const orders = db.orders
      .filter(
        (o) =>
          o.restaurantId === restaurant.id &&
          o.fulfillmentType === 'delivery' &&
          o.status !== 'cancelled'
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 40);

    const savedDrivers = (db.drivers || [])
      .filter((d) => d.restaurantId === restaurant.id && d.active !== false)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((d) => ({
        id: d.id,
        name: d.name,
        phone: d.phone,
      }));

    res.json({
      restaurant: {
        id: restaurant.id,
        slug: restaurant.slug,
        name: restaurant.name,
        nameEn: restaurant.nameEn,
        phone: restaurant.phone,
        address: restaurant.address || '',
        locationLat: restaurant.locationLat ?? null,
        locationLng: restaurant.locationLng ?? null,
        googleMapsUrl: restaurant.googleMapsUrl || '',
        defaultDriverName: restaurant.defaultDriverName || '',
        defaultDriverPhone: restaurant.defaultDriverPhone || '',
        drivers: savedDrivers,
      },
      orders,
    });
  });

  // Shared Driver Portal: update live courier GPS coordinates
  app.post('/api/public/driver/:slug/location', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const orderId = sanitizeString(req.body?.orderId, 60);
    const driverName = sanitizeString(req.body?.driverName, 80);
    const driverPhone = sanitizeString(req.body?.driverPhone, 32);
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'إحداثيات GPS للمندوب غير صالحة.' });
      return;
    }

    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }

    const now = new Date().toISOString();
    const fixedLat = Number(lat.toFixed(6));
    const fixedLng = Number(lng.toFixed(6));
    let updatedCount = 0;

    await mutateDb((draft) => {
      for (const o of draft.orders) {
        if (o.restaurantId !== restaurant.id || o.fulfillmentType !== 'delivery') continue;
        const matchesOrder = orderId
          ? o.id === orderId
          : o.status === 'out_for_delivery';
        if (!matchesOrder) continue;

        o.driverLat = fixedLat;
        o.driverLng = fixedLng;
        o.driverUpdatedAt = now;
        if (driverName && !o.driverName) o.driverName = driverName;
        if (driverPhone && !o.driverPhone) o.driverPhone = driverPhone;
        updatedCount += 1;
      }
    });

    if (updatedCount > 0) {
      scheduleCloudSyncForUser(restaurant.ownerId);
    }
    res.json({ ok: true, updatedCount, lat: fixedLat, lng: fixedLng, updatedAt: now });
  });

  // Shared Driver Portal: courier marks order out_for_delivery or completed
  app.patch('/api/public/driver/:slug/orders/:orderId/status', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const orderId = sanitizeString(req.params.orderId, 60);
    const statusRaw = req.body?.status;
    if (statusRaw !== 'out_for_delivery' && statusRaw !== 'completed') {
      res.status(400).json({ error: 'الحالة المسموحة للمندوب هي جاري التوصيل أو تم التوصيل فقط.' });
      return;
    }

    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    const existing = db.orders.find(
      (o) => o.id === orderId && o.restaurantId === restaurant.id && o.fulfillmentType === 'delivery'
    );
    if (!existing) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    if (existing.status === 'cancelled') {
      res.status(400).json({ error: 'هذا الطلب ملغى نهائياً ولا يمكن تعديله أو تحويله إلى مكتمل.' });
      return;
    }
    if (existing.status === 'completed') {
      res.status(400).json({ error: 'هذا الطلب مكتمل نهائياً ولا يمكن تغيير حالته.' });
      return;
    }

    const driverName = sanitizeString(req.body?.driverName, 80);
    const driverPhone = sanitizeString(req.body?.driverPhone, 32);
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const hasCoords =
      req.body?.lat !== undefined &&
      req.body?.lng !== undefined &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;

    const now = new Date().toISOString();
    const updated = await mutateDb((draft) => {
      const target = draft.orders.find((o) => o.id === orderId)!;
      if (target.status === 'cancelled' || target.status === 'completed') return target;
      if (!target.invoiceNumber) target.invoiceNumber = generateInvoiceNumber(restaurant, target);
      target.status = statusRaw;
      if (!target.acceptedAt) target.acceptedAt = now;
      if (statusRaw === 'out_for_delivery') {
        if (!target.outForDeliveryAt) target.outForDeliveryAt = now;
        if (!target.estimatedMinutes) target.estimatedMinutes = 25;
      }
      if (statusRaw === 'completed' && !target.completedAt) {
        target.completedAt = now;
      }
      if (driverName) target.driverName = driverName;
      if (driverPhone) target.driverPhone = driverPhone;
      if (hasCoords) {
        target.driverLat = Number(lat.toFixed(6));
        target.driverLng = Number(lng.toFixed(6));
        target.driverUpdatedAt = now;
      }
      return target;
    });

    void dispatchPosWebhookForOrder({
      restaurantId: restaurant.id,
      order: updated,
      eventType: 'order.status',
    })
      .then(() => {
        if (statusRaw === 'completed') {
          return dispatchPosWebhookForOrder({
            restaurantId: restaurant.id,
            order: updated,
            eventType: 'invoice.issued',
          });
        }
        return null;
      })
      .catch(() => undefined);

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.json({ order: updated });
  });

  // Public customer order reminder (creates notification in restaurant dashboard with 45s cooldown)
  app.post('/api/public/menu/:slug/orders/:orderId/remind', async (req, res) => {
    const slug = sanitizeString(req.params.slug, 80);
    const orderId = sanitizeString(req.params.orderId, 60);
    const phone = sanitizeString(req.body?.phone, 32);
    const note = sanitizeString(req.body?.note, 160);

    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (getRestaurantAccessState(restaurant).isExpired) {
      res.status(402).json({
        error: 'انتهى اشتراك هذا المطعم مؤقتاً، خدمة متابعة وتذكير الطلبات متوقفة لحين التجديد.',
      });
      return;
    }
    const existing = db.orders.find((o) => o.id === orderId && o.restaurantId === restaurant.id);
    if (!existing) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    if (phone && !phonesMatch(existing.customerPhone, phone)) {
      res.status(403).json({ error: 'رقم الهاتف غير مطابق لهذا الطلب.' });
      return;
    }
    if (existing.status === 'completed' || existing.status === 'cancelled') {
      res.status(400).json({ error: 'تم إغلاق هذا الطلب بالفعل ولا يحتاج لتذكير.' });
      return;
    }

    const nowMs = Date.now();
    if (existing.remindedAt) {
      const lastMs = new Date(existing.remindedAt).getTime();
      if (Number.isFinite(lastMs) && nowMs - lastMs < 45_000) {
        const waitSec = Math.ceil((45_000 - (nowMs - lastMs)) / 1000);
        res.status(429).json({
          error: `تم إرسال التذكير قبل قليل، يمكنك إرسال تذكير جديد بعد ${waitSec} ثانية.`,
          waitSeconds: waitSec,
        });
        return;
      }
    }

    const now = new Date(nowMs).toISOString();
    const updatedOrder = await mutateDb((draft) => {
      const target = draft.orders.find((o) => o.id === existing.id)!;
      target.remindedAt = now;
      target.reminderCount = (target.reminderCount || 0) + 1;

      const notification: RestaurantNotification = {
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: restaurant.id,
        type: 'order',
        title: `تذكير عاجل على الطلب #${target.orderNumber}`,
        message: note
          ? `العميل ${target.customerName} يذكّر بالطلب: ${note}`
          : `العميل ${target.customerName} (${target.customerPhone}) أرسل تذكيراً بمتابعة حالة طلبه.`,
        read: false,
        refId: target.id,
        createdAt: now,
      };
      draft.notifications.push(notification);
      return target;
    });

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.json({ order: updatedOrder, cooldownSeconds: 45 });
  });

  // Public customer table reservation submission
  app.post('/api/public/menu/:slug/reservations', async (req, res) => {
    await syncExpiredReservations();
    const slug = sanitizeString(req.params.slug, 80);
    const db = readDb();
    const restaurant = db.restaurants.find((r) => r.slug === slug);
    if (!restaurant) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (getRestaurantAccessState(restaurant).isExpired) {
      res.status(402).json({
        error: 'انتهت الفترة التجريبية لهذا المطعم، حجوزات الطاولات متوقفة مؤقتاً حتى تجديد الاشتراك.',
      });
      return;
    }
    if (!getRestaurantPlanCapabilities(restaurant).canUseTablesAndReservations) {
      res.status(403).json({
        error: 'حجز الطاولات متاح للمطاعم المشتركة في الباقة الاحترافية أو الأعمال.',
      });
      return;
    }

    const tableId = sanitizeString(req.body?.tableId, 60);
    const customerName = sanitizeString(req.body?.customerName, 80);
    const customerPhone = sanitizeString(req.body?.customerPhone, 32);
    const date = sanitizeString(req.body?.date, 20);
    const time = sanitizeString(req.body?.time, 20);
    const rawEndTime = sanitizeString(req.body?.endTime, 20);
    const notes = sanitizeString(req.body?.notes, 200);
    const rawDur = Number(req.body?.durationMinutes);
    let durationMinutes =
      Number.isFinite(rawDur) && rawDur >= 30 && rawDur <= 360 ? Math.round(rawDur) : 90;

    if (!tableId || customerName.length < 2 || customerPhone.length < 5 || !date || !time) {
      res.status(400).json({ error: 'يرجى تحديد الطاولة وإدخال الاسم والهاتف والتاريخ والوقت.' });
      return;
    }

    const startMatch = /^(\d{1,2}):(\d{2})$/.exec(time);
    const endMatch = /^(\d{1,2}):(\d{2})$/.exec(rawEndTime);
    let endTime = rawEndTime;
    if (startMatch) {
      const startTotalMins = Number(startMatch[1]) * 60 + Number(startMatch[2]);
      if (endMatch) {
        let endTotalMins = Number(endMatch[1]) * 60 + Number(endMatch[2]);
        if (endTotalMins <= startTotalMins) {
          endTotalMins += 24 * 60;
        }
        const diff = endTotalMins - startTotalMins;
        if (diff >= 30 && diff <= 360) {
          durationMinutes = diff;
        }
      }
      if (!endMatch) {
        const computedEnd = (startTotalMins + durationMinutes) % (24 * 60);
        const hh = String(Math.floor(computedEnd / 60)).padStart(2, '0');
        const mm = String(computedEnd % 60).padStart(2, '0');
        endTime = `${hh}:${mm}`;
      }
    }

    const table = db.tables.find((t) => t.id === tableId && t.restaurantId === restaurant.id);
    if (!table) {
      res.status(404).json({ error: 'الطاولة المحددة غير موجودة.' });
      return;
    }
    if (table.status !== 'available') {
      res.status(409).json({ error: 'هذه الطاولة محجوزة أو مشغولة حالياً، يرجى اختيار طاولة أخرى.' });
      return;
    }

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const parsedStartMs = Date.parse(`${date}T${time}:00`);
    const endsAtMs =
      Number.isFinite(parsedStartMs) && parsedStartMs + durationMinutes * 60_000 > nowMs
        ? parsedStartMs + durationMinutes * 60_000
        : nowMs + durationMinutes * 60_000;
    const endsAt = new Date(endsAtMs).toISOString();
    const reservationCode = `RES-${crypto.randomInt(1000, 9999)}`;

    const reservation: TableReservation = {
      id: `res_${crypto.randomUUID().slice(0, 10)}`,
      reservationCode,
      restaurantId: restaurant.id,
      tableId: table.id,
      tableNumber: table.tableNumber,
      chairs: table.chairs,
      tableType: table.tableType,
      customerName,
      customerPhone,
      date,
      time,
      endTime: endTime || undefined,
      durationMinutes,
      endsAt,
      notes,
      status: 'pending',
      createdAt: now,
    };

    const tableTypeAr: Record<TableType, string> = {
      indoor: 'داخلية',
      family: 'عائلات',
      outdoor: 'خارجية',
      vip: 'VIP خاصة',
    };

    const notification: RestaurantNotification = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: restaurant.id,
      type: 'reservation',
      title: `حجز طاولة ${table.tableNumber} (${table.chairs} كراسي · ${tableTypeAr[table.tableType]})`,
      message: `العميل ${customerName} (${customerPhone}) حجز بتاريخ ${date} الساعة ${time} لمدة ${durationMinutes} دقيقة`,
      read: false,
      refId: reservation.id,
      createdAt: now,
    };

    await mutateDb((draft) => {
      const tbl = draft.tables.find((t) => t.id === table.id);
      if (tbl) tbl.status = 'reserved';
      draft.reservations.push(reservation);
      draft.notifications.push(notification);
    });

    scheduleCloudSyncForUser(restaurant.ownerId);
    res.status(201).json({ reservation });
  });

  // Register via Email & Password (blocked when Firebase Auth is active so all owner accounts use real Firebase verification)
  app.post('/api/auth/register', async (req, res) => {
    if (getEffectiveFirebaseConfig()) {
      res.status(403).json({
        error: 'يجب إنشاء الحساب عبر Firebase Authentication وتأكيد البريد الإلكتروني أولاً.',
      });
      return;
    }

    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = sanitizeString(req.body?.name, 80);
    const phone = sanitizeString(req.body?.phone, 32);
    const businessType = sanitizeBusinessActivity(req.body?.businessType);
    const restaurantName = sanitizeString(req.body?.restaurantName, 80) || (name ? `مطعم ${name}` : 'مطعمي');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }
    if (name.length < 2 || /^\d+$/.test(name)) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل الحقيقي.' });
      return;
    }
    if (!isPlausiblePhone(phone)) {
      res.status(400).json({ error: 'يرجى اختيار كود الدولة وإدخال رقم هاتف حقيقي وصحيح.' });
      return;
    }

    const existing = readDb().users.find((u) => u.email === email);
    if (existing) {
      res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل مسبقاً.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const userId = `usr_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    const newUser = {
      id: userId,
      email,
      name,
      phone,
      businessType,
      passwordHash: hash,
      salt,
      provider: 'email' as const,
      role: 'restaurant_owner' as const,
      createdAt: now,
    };

    const hasPendingSupervisorInvite = readDb().supervisors.some(
      (s) => s.email.toLowerCase() === email && s.status === 'pending'
    );
    const starter = hasPendingSupervisorInvite
      ? null
      : createStarterRestaurantData(userId, restaurantName, restaurantName, phone, businessType);

    await mutateDb((draft) => {
      draft.users.push(newUser);
      activateSupervisorsForUser(draft, newUser);
      if (starter) {
        draft.restaurants.push(starter.restaurant);
        draft.categories.push(...starter.categories);
        draft.menuItems.push(...starter.items);
        draft.tables.push(...starter.tables);
      }
    });

    const token = signToken({ sub: newUser.id, email: newUser.email, role: newUser.role });
    res.status(201).json({
      token,
      user: toPublicUser(newUser),
      restaurant: starter?.restaurant || null,
    });
  });

  // Login via Email & Password (blocked when Firebase Auth is active so all owner logins go through Firebase)
  app.post('/api/auth/login', async (req, res) => {
    if (getEffectiveFirebaseConfig()) {
      res.status(403).json({
        error: 'يجب تسجيل الدخول عبر Firebase Authentication.',
      });
      return;
    }

    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || user.provider !== 'email' || !verifyPassword(password, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
      return;
    }

    if (db.supervisors.some((s) => s.email.toLowerCase() === email && s.status === 'pending')) {
      await mutateDb((draft) => {
        activateSupervisorsForUser(draft, user);
      });
    }

    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    res.json({ token, user: toPublicUser(user) });
  });

  // Dedicated Supervisor Login (requires Email + Password + Registered Phone Number)
  app.post('/api/auth/supervisor-login', async (req, res) => {
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const phone = sanitizeString(req.body?.phone, 32);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || normalizeDigits(phone).length < 6) {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور ورقم الهاتف المسجل للمشرف.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash, user.salt)) {
      res.status(401).json({ error: 'بيانات دخول المشرف غير صحيحة (البريد أو كلمة المرور).' });
      return;
    }

    const matchingSup = db.supervisors.find(
      (s) =>
        s.email.toLowerCase() === email &&
        (phonesMatch(s.phone, phone) || (!s.phone && phonesMatch(user.phone, phone)))
    );
    if (!matchingSup) {
      res.status(403).json({
        error: 'رقم الهاتف غير مطابق لحساب المشرف أو لم تتم إضافتك كمشرف لأي منيو بعد.',
      });
      return;
    }

    if (matchingSup.status === 'pending' || !matchingSup.userId) {
      await mutateDb((draft) => {
        activateSupervisorsForUser(draft, user);
      });
    }

    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    res.json({ token, user: toPublicUser(user) });
  });

  // Continue with Google (verifies real Google ID Token via Google tokeninfo endpoint)
  app.post('/api/auth/google', async (req, res) => {
    const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
    const db = readDb();
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || db.platformSettings.googleClientId || '').trim();

    if (!googleClientId) {
      res.status(400).json({
        error: 'تسجيل الدخول عبر Google غير مفعل بعد. يرجى إضافة Google Client ID من لوحة إعدادات الربط.',
      });
      return;
    }
    if (!credential) {
      res.status(400).json({ error: 'رمز التحقق من Google مفقود.' });
      return;
    }

    try {
      const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
      const gRes = await fetch(verifyUrl);
      if (!gRes.ok) {
        res.status(401).json({ error: 'تعذر التحقق من حساب Google.' });
        return;
      }
      const info = (await gRes.json()) as {
        aud?: string;
        email?: string;
        email_verified?: string;
        name?: string;
      };
      if (info.aud !== googleClientId || info.email_verified !== 'true' || !info.email) {
        res.status(401).json({ error: 'بيانات Google غير صالحة أو غير مؤكدة.' });
        return;
      }

      const email = info.email.toLowerCase();
      const displayName = sanitizeString(info.name || email.split('@')[0], 80);
      const requestedPhone = sanitizeString(req.body?.phone, 32);
      const requestedRestName = sanitizeString(req.body?.restaurantName, 80);
      const requestedBiz = req.body?.businessType
        ? sanitizeBusinessActivity(req.body.businessType)
        : undefined;

      const currentDb = readDb();
      let user = currentDb.users.find((u) => u.email.toLowerCase() === email);
      let isNewUser = false;
      if (!user) {
        isNewUser = true;
        const userId = `usr_${crypto.randomUUID().slice(0, 10)}`;
        const now = new Date().toISOString();
        const newUser = {
          id: userId,
          email,
          name: displayName,
          phone: requestedPhone,
          businessType: requestedBiz,
          passwordHash: '',
          salt: '',
          provider: 'google' as const,
          role: 'restaurant_owner' as const,
          createdAt: now,
        };
        const hasInvite = currentDb.supervisors.some(
          (s) => s.email.toLowerCase() === email && s.status === 'pending'
        );
        const restName = requestedRestName || `مطعم ${displayName}`;
        const starter = hasInvite
          ? null
          : createStarterRestaurantData(
              userId,
              restName,
              restName,
              requestedPhone,
              requestedBiz || 'restaurant'
            );
        await mutateDb((draft) => {
          draft.users.push(newUser);
          activateSupervisorsForUser(draft, newUser);
          if (starter) {
            draft.restaurants.push(starter.restaurant);
            draft.categories.push(...starter.categories);
            draft.menuItems.push(...starter.items);
            draft.tables.push(...starter.tables);
          }
        });
        user = newUser;
      } else {
        const ownedRest = currentDb.restaurants.find((r) => r.ownerId === user!.id);
        await mutateDb((draft) => {
          const uDraft = draft.users.find((x) => x.id === user!.id);
          if (uDraft) {
            if (!uDraft.phone && (requestedPhone || ownedRest?.phone)) {
              uDraft.phone = requestedPhone || ownedRest?.phone || '';
            }
            if (!uDraft.businessType && (requestedBiz || ownedRest?.businessType)) {
              uDraft.businessType = requestedBiz || ownedRest?.businessType || 'restaurant';
            }
            user = uDraft;
          }
          if (draft.supervisors.some((s) => s.email.toLowerCase() === email && s.status === 'pending')) {
            activateSupervisorsForUser(draft, uDraft || user!);
          }
        });
      }

      const freshDb = readDb();
      const isSupervisor = freshDb.supervisors.some((s) => s.email.toLowerCase() === email);
      const hasManagedRestaurant = freshDb.restaurants.some((r) => canManageRestaurant(freshDb, r, user!.id));
      const needsOnboarding =
        !isSupervisor &&
        !hasManagedRestaurant &&
        (!user.phone || !user.businessType || (isNewUser && (!requestedPhone || !requestedRestName)));
      const token = signToken({ sub: user.id, email: user.email, role: user.role });
      res.json({ token, user: toPublicUser(user), needsOnboarding });
    } catch {
      res.status(502).json({ error: 'حدث خطأ أثناء الاتصال بخادم التحقق من Google.' });
    }
  });

  // Check if email already exists (in local store & Firebase Auth) + return sign-in providers safely
  app.post('/api/auth/check-email', async (req, res) => {
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة.' });
      return;
    }

    const db = readDb();
    const providers = new Set<'email' | 'google'>();
    const localUser = db.users.find((u) => u.email.toLowerCase() === email);
    if (localUser) {
      if (Array.isArray(localUser.authProviders) && localUser.authProviders.length > 0) {
        for (const p of localUser.authProviders) providers.add(p);
      } else {
        providers.add(localUser.provider);
      }
    }

    const fbCfg = getEffectiveFirebaseConfig();
    const fbApiKey = fbCfg?.apiKey || '';
    if (fbApiKey) {
      try {
        const origin =
          (typeof req.headers.origin === 'string' && isSafeHttpUrl(req.headers.origin)
            ? req.headers.origin
            : '') ||
          (fbCfg?.authDomain ? `https://${fbCfg.authDomain}` : 'https://menuplus.online');
        const checkRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${encodeURIComponent(
            fbApiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier: email,
              continueUri: origin,
            }),
            signal: AbortSignal.timeout(2000),
          }
        );
        if (checkRes.ok) {
          const checkData = (await checkRes.json()) as {
            registered?: boolean;
            signinMethods?: string[];
            allProviders?: string[];
          };
          const methods = [
            ...(Array.isArray(checkData.signinMethods) ? checkData.signinMethods : []),
            ...(Array.isArray(checkData.allProviders) ? checkData.allProviders : []),
          ];
          if (methods.includes('google.com')) providers.add('google');
          if (methods.includes('password') || methods.includes('emailLink')) providers.add('email');
          if (checkData.registered && providers.size === 0) {
            providers.add('email');
          }
        }
      } catch {
        // Non-fatal fallback to local DB check
      }
    }

    res.json({
      exists: providers.size > 0,
      providers: Array.from(providers),
    });
  });

  // Best-effort owner cloud backup to Firebase Firestore (requires authenticated owner + Firebase ID token)
  app.post('/api/workspace/cloud-backup', requireAuth, async (req: AuthedRequest, res) => {
    const firebaseIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';
    const fbCfg = getEffectiveFirebaseConfig();
    if (!fbCfg?.apiKey || !fbCfg?.projectId || !firebaseIdToken) {
      res.json({ ok: false });
      return;
    }
    try {
      const fbUser = await lookupFirebaseUserByIdToken(firebaseIdToken, fbCfg.apiKey);
      const db = readDb();
      const user = db.users.find((u) => u.id === req.auth!.sub);
      if (!fbUser?.localId || !user) {
        res.json({ ok: false });
        return;
      }
      const ownsUid =
        user.firebaseUid === fbUser.localId ||
        Boolean(user.linkedFirebaseUids?.includes(fbUser.localId)) ||
        user.email.toLowerCase() === fbUser.email.toLowerCase();
      if (!ownsUid) {
        res.status(403).json({ error: 'غير مصرح بمزامنة هذا الحساب.' });
        return;
      }
      activeFirebaseSessions.set(user.id, {
        firebaseUid: fbUser.localId,
        idToken: firebaseIdToken,
        email: fbUser.email.toLowerCase(),
        verifiedAtMs: Date.now(),
        expiresAtMs: decodeFirebaseJwtExpMs(firebaseIdToken),
      });
      const ok = await persistUserCloudNow(user.id, fbUser.localId, firebaseIdToken);
      res.json({ ok });
    } catch {
      res.json({ ok: false });
    }
  });

  // Firebase Auth ID Token Verification (Email/Password or Google via Firebase Web Config)
  app.post('/api/auth/firebase', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const flow = req.body?.flow === 'register' ? 'register' : 'login';
    const requestedName = sanitizeString(req.body?.name, 80);
    const requestedRestName = sanitizeString(req.body?.restaurantName, 80);
    const requestedPhone = sanitizeString(req.body?.phone, 32);
    const requestedBiz = req.body?.businessType
      ? sanitizeBusinessActivity(req.body.businessType)
      : undefined;
    const fbCfg = getEffectiveFirebaseConfig();
    const fbApiKey = fbCfg?.apiKey || '';

    if (!fbApiKey) {
      res.status(400).json({
        error: 'ربط Firebase غير مفعل بعد. يرجى إدخال إعدادات Firebase من بوابة الربط البرمجي.',
      });
      return;
    }
    if (!idToken) {
      res.status(400).json({ error: 'رمز التحقق من Firebase مفقود.' });
      return;
    }

    try {
      const fbUser = await lookupFirebaseUserByIdToken(idToken, fbApiKey);
      if (!fbUser || !fbUser.email) {
        res.status(401).json({ error: 'تعذر التحقق من جلسة Firebase.' });
        return;
      }

      const isGoogleProvider = Boolean(
        fbUser.providerUserInfo?.some((p) => p.providerId === 'google.com')
      );
      const hasPasswordProvider = Boolean(
        fbUser.providerUserInfo?.some((p) => p.providerId === 'password')
      );
      if (!fbUser.emailVerified && !isGoogleProvider) {
        res.status(403).json({
          error: 'يرجى تأكيد بريدك الإلكتروني أولاً عبر رابط التفعيل المرسل من Firebase إلى بريدك.',
          needsEmailVerification: true,
        });
        return;
      }

      const email = fbUser.email.toLowerCase();
      const firebaseUid = fbUser.localId || '';
      const displayName = sanitizeString(
        requestedName || fbUser.displayName || email.split('@')[0],
        80
      );

      let currentDb = readDb();
      let user = findUserByFirebaseIdentity(currentDb, firebaseUid, email);
      const hasCompletedRestLocally = Boolean(
        user &&
          currentDb.restaurants.some(
            (r) => canManageRestaurant(currentDb, r, user!.id) && !r.needsProfileSetup
          )
      );

      // Restore from Firestore when user is missing locally (e.g. after ephemeral Render container restart)
      // OR when local DB has no completed restaurant for this user yet.
      let loadedCloudSnapshot: FirestoreWorkspaceSnapshot | null = null;
      let cloudLoadErrored = false;
      if (firebaseUid && (!user || !hasCompletedRestLocally)) {
        const cloudLoad = await loadUserWorkspaceDetailed(firebaseUid, idToken, fbCfg);
        if (cloudLoad.status === 'found') {
          loadedCloudSnapshot = cloudLoad.snapshot;
          user = await mutateDb((draft) =>
            mergeSnapshotIntoDb(draft, loadedCloudSnapshot!, firebaseUid)
          );
          currentDb = readDb();
        } else if (cloudLoad.status === 'error') {
          cloudLoadErrored = true;
          if (!user) {
            res.status(503).json({
              error:
                'تعذر التحقق من نسخة مطعمك السحابية في Firestore مؤقتاً. يرجى إعادة المحاولة بعد لحظات حفاظاً على بياناتك ومنع إنشاء حساب مكرر.',
              cloudUnavailable: true,
            });
            return;
          }
        }
      }

      // Reject duplicate email signup when email already belongs to an existing account with another UID/provider
      if (
        user &&
        flow === 'register' &&
        !isGoogleProvider &&
        user.firebaseUid &&
        firebaseUid &&
        user.firebaseUid !== firebaseUid &&
        !user.linkedFirebaseUids?.includes(firebaseUid)
      ) {
        res.status(409).json({
          error:
            'هذا البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول إلى حسابك أو استخدام بريد إلكتروني آخر',
        });
        return;
      }

      let isNewUser = false;
      if (!user) {
        if (requestedPhone && !isPlausiblePhone(requestedPhone)) {
          res.status(400).json({ error: 'يرجى إدخال رقم هاتف حقيقي وصحيح مع كود الدولة.' });
          return;
        }
        isNewUser = true;
        const userId = `usr_${crypto.randomUUID().slice(0, 10)}`;
        const now = new Date().toISOString();
        const detectedProviders: Array<'email' | 'google'> = [];
        if (isGoogleProvider) detectedProviders.push('google');
        if (hasPasswordProvider || !isGoogleProvider) detectedProviders.push('email');

        const newUser: StoredUser = {
          id: userId,
          email,
          name: displayName,
          phone: requestedPhone,
          businessType: requestedBiz,
          firebaseUid: firebaseUid || undefined,
          linkedFirebaseUids: firebaseUid ? [firebaseUid] : [],
          authProviders: detectedProviders,
          passwordHash: '',
          salt: '',
          provider: isGoogleProvider ? ('google' as const) : ('email' as const),
          role: 'restaurant_owner' as const,
          createdAt: now,
        };
        const hasInvite = currentDb.supervisors.some(
          (s) => s.email.toLowerCase() === email && s.status === 'pending'
        );
        const deferGoogleOnboarding =
          isGoogleProvider && (!requestedPhone || !requestedRestName);
        const restName = requestedRestName || `مطعم ${displayName}`;
        const starter =
          hasInvite || deferGoogleOnboarding
            ? null
            : createStarterRestaurantData(
                userId,
                restName,
                restName,
                requestedPhone,
                requestedBiz || 'restaurant',
                { ownerFirebaseUid: firebaseUid || undefined, needsProfileSetup: false }
              );
        await mutateDb((draft) => {
          draft.users.push(newUser);
          activateSupervisorsForUser(draft, newUser);
          if (starter) {
            draft.restaurants.push(starter.restaurant);
            draft.categories.push(...starter.categories);
            draft.menuItems.push(...starter.items);
            draft.tables.push(...starter.tables);
          }
        });
        user = newUser;
      } else {
        await mutateDb((draft) => {
          const uDraft = draft.users.find((x) => x.id === user!.id);
          if (uDraft) {
            if (firebaseUid) {
              if (!uDraft.firebaseUid) {
                uDraft.firebaseUid = firebaseUid;
              }
              uDraft.linkedFirebaseUids = Array.from(
                new Set([...(uDraft.linkedFirebaseUids || []), firebaseUid])
              );
            }
            const nextProviders = new Set<'email' | 'google'>(
              uDraft.authProviders?.length ? uDraft.authProviders : [uDraft.provider]
            );
            if (isGoogleProvider) nextProviders.add('google');
            if (hasPasswordProvider) nextProviders.add('email');
            uDraft.authProviders = Array.from(nextProviders);

            relinkUserRestaurants(draft, uDraft, firebaseUid || undefined);
            const ownedRest = draft.restaurants.find((r) => r.ownerId === uDraft.id);

            if (!uDraft.phone && (requestedPhone || ownedRest?.phone)) {
              uDraft.phone = requestedPhone || ownedRest?.phone || '';
            }
            if (!uDraft.businessType && (requestedBiz || ownedRest?.businessType)) {
              uDraft.businessType = requestedBiz || ownedRest?.businessType || 'restaurant';
            }
            if (ownedRest) {
              const hasCatalog =
                draft.categories.some((c) => c.restaurantId === ownedRest.id) ||
                draft.menuItems.some((m) => m.restaurantId === ownedRest.id) ||
                draft.orders.some((o) => o.restaurantId === ownedRest.id);
              if (requestedRestName && ownedRest.needsProfileSetup === true) {
                ownedRest.name = requestedRestName;
                ownedRest.nameEn = requestedRestName;
                ownedRest.needsProfileSetup = false;
              } else if (ownedRest.needsProfileSetup === true && ownedRest.name && hasCatalog) {
                ownedRest.needsProfileSetup = false;
              }
            }
            user = uDraft;
          }
          if (
            draft.supervisors.some((s) => s.email.toLowerCase() === email && s.status === 'pending')
          ) {
            activateSupervisorsForUser(draft, uDraft || user!);
          }
        });
      }

      if (firebaseUid && user) {
        activeFirebaseSessions.set(user.id, {
          firebaseUid,
          idToken,
          email,
          verifiedAtMs: Date.now(),
          expiresAtMs: decodeFirebaseJwtExpMs(idToken),
        });
      }

      const freshDb = readDb();
      const isSupervisor = freshDb.supervisors.some((s) => s.email.toLowerCase() === email);
      const managedRestaurants = freshDb.restaurants.filter((r) =>
        canManageRestaurant(freshDb, r, user!.id)
      );
      const hasCompletedRestaurant = managedRestaurants.some((r) => !r.needsProfileSetup);
      const needsOnboarding =
        !isSupervisor &&
        !hasCompletedRestaurant &&
        (managedRestaurants.length === 0 ||
          Boolean(managedRestaurants[0]?.needsProfileSetup) ||
          (isNewUser && isGoogleProvider && (!requestedPhone || !requestedRestName)));

      // Persist to Firestore (never overwrite a richer or temporarily unreadable cloud snapshot)
      const cloudRestCount = loadedCloudSnapshot?.restaurants?.length || 0;
      if (firebaseUid && !cloudLoadErrored && managedRestaurants.length >= cloudRestCount) {
        if (isNewUser || managedRestaurants.length > 0) {
          await awaitCloudSyncBounded(user!.id, 1800, firebaseUid, idToken);
        } else {
          scheduleCloudSyncForUser(user!.id);
        }
      }

      const token = signToken({ sub: user!.id, email: user!.email, role: user!.role });
      res.json({ token, user: toPublicUser(user!), needsOnboarding });
    } catch {
      res.status(502).json({ error: 'حدث خطأ أثناء الاتصال بخدمة التحقق من Firebase.' });
    }
  });

  // Complete Business Activity + Phone onboarding after Google sign-up
  app.post('/api/auth/onboarding', requireAuth, async (req: AuthedRequest, res) => {
    const businessType = sanitizeBusinessActivity(req.body?.businessType);
    const phone = sanitizeString(req.body?.phone, 32);
    const restaurantName = sanitizeString(req.body?.restaurantName, 80);
    if (!isPlausiblePhone(phone)) {
      res.status(400).json({ error: 'يرجى اختيار كود الدولة وإدخال رقم هاتف حقيقي وصحيح.' });
      return;
    }
    if (restaurantName.length < 2 || /^\d+$/.test(restaurantName)) {
      res.status(400).json({ error: 'يرجى إدخال اسم حقيقي للمطعم أو النشاط التجاري.' });
      return;
    }

    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const fbCfg = getEffectiveFirebaseConfig();
    if (!readDb().users.some((u) => u.id === req.auth!.sub) && fbSess && fbCfg) {
      const snap = await loadUserWorkspaceFromFirestore(fbSess.firebaseUid, fbSess.idToken, fbCfg);
      if (snap) {
        await mutateDb((draft) => {
          mergeSnapshotIntoDb(draft, snap, fbSess.firebaseUid);
        });
      }
    }

    const result = await mutateDb((draft) => {
      const user =
        draft.users.find((u) => u.id === req.auth!.sub) ||
        draft.users.find((u) => u.email.toLowerCase() === req.auth!.email.toLowerCase());
      if (!user) return null;
      user.businessType = businessType;
      user.phone = phone;
      relinkUserRestaurants(draft, user, fbSess?.firebaseUid);
      let owned = draft.restaurants.find((r) => r.ownerId === user.id);
      if (owned) {
        owned.businessType = businessType;
        owned.phone = phone;
        owned.whatsappNumber = owned.whatsappNumber || phone;
        owned.ownerFirebaseUid = owned.ownerFirebaseUid || user.firebaseUid || fbSess?.firebaseUid;
        if (owned.needsProfileSetup || !owned.name) {
          owned.name = restaurantName;
          owned.nameEn = restaurantName;
        }
        owned.needsProfileSetup = false;
      } else {
        const isSupervisor = draft.supervisors.some(
          (s) => s.email.toLowerCase() === user.email.toLowerCase()
        );
        if (!isSupervisor) {
          const starter = createStarterRestaurantData(
            user.id,
            restaurantName,
            restaurantName,
            phone,
            businessType,
            { ownerFirebaseUid: user.firebaseUid || fbSess?.firebaseUid, needsProfileSetup: false }
          );
          draft.restaurants.push(starter.restaurant);
          draft.categories.push(...starter.categories);
          draft.menuItems.push(...starter.items);
          draft.tables.push(...starter.tables);
          owned = starter.restaurant;
        }
      }
      return { user: toPublicUser(user), restaurant: owned || null, ownerId: user.id };
    });

    if (!result) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    await awaitCloudSyncBounded(
      result.ownerId,
      2500,
      fbSess?.firebaseUid,
      fbSess?.idToken
    );
    res.json({ user: result.user, restaurant: result.restaurant });
  });

  // Get current authenticated owner/supervisor workspace
  app.get('/api/restaurant/my', requireAuth, async (req: AuthedRequest, res) => {
    await syncExpiredReservations();
    let db = readDb();
    const fbCfg = getEffectiveFirebaseConfig();
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);

    let user =
      db.users.find((u) => u.id === req.auth!.sub) ||
      (fbSess ? findUserByFirebaseIdentity(db, fbSess.firebaseUid, fbSess.email) : undefined);

    const hasLocalManaged = Boolean(
      user && db.restaurants.some((r) => canManageRestaurant(db, r, user!.id))
    );
    if ((!user || !hasLocalManaged) && fbSess && fbCfg) {
      const cloudLoad = await loadUserWorkspaceDetailed(
        fbSess.firebaseUid,
        fbSess.idToken,
        fbCfg
      );
      if (cloudLoad.status === 'found') {
        user = await mutateDb((draft) =>
          mergeSnapshotIntoDb(draft, cloudLoad.snapshot, fbSess.firebaseUid)
        );
        db = readDb();
      } else if (cloudLoad.status === 'error' && !user) {
        res.status(503).json({
          error: 'تعذر استعادة بيانات المطعم من السحابة مؤقتاً، يرجى إعادة المحاولة.',
          cloudUnavailable: true,
        });
        return;
      }
    }

    if (!user) {
      res.status(404).json({ error: 'الحساب غير موجود.' });
      return;
    }
    if (fbSess) {
      activeFirebaseSessions.set(user.id, fbSess);
    }

    // Link any pending supervisor invite or any orphaned restaurant sharing the same Firebase UID
    const hasPendingInvite = db.supervisors.some(
      (s) => s.email.toLowerCase() === user!.email.toLowerCase() && s.status === 'pending'
    );
    const uidSet = new Set<string>(
      [user.firebaseUid, ...(user.linkedFirebaseUids || [])].filter((x): x is string => Boolean(x))
    );
    const hasUnlinkedUidRestaurant =
      uidSet.size > 0 &&
      db.restaurants.some(
        (r) => r.ownerFirebaseUid && uidSet.has(r.ownerFirebaseUid) && r.ownerId !== user!.id
      );
    if (hasPendingInvite || hasUnlinkedUidRestaurant) {
      await mutateDb((draft) => {
        const uDraft = draft.users.find((u) => u.id === user!.id) || user!;
        activateSupervisorsForUser(draft, uDraft);
        relinkUserRestaurants(draft, uDraft);
      });
    }

    const activeRestForBackfill =
      (sanitizeString(req.query?.restaurantId, 60) &&
        readDb().restaurants.find(
          (r) => r.id === sanitizeString(req.query?.restaurantId, 60) && canManageRestaurant(readDb(), r, user!.id)
        )) ||
      readDb().restaurants.find((r) => canManageRestaurant(readDb(), r, user!.id));
    if (activeRestForBackfill) {
      await Promise.race([
        backfillRestaurantMenuTranslations(activeRestForBackfill.id, readDb(), mutateDb, 20).catch(
          () => false
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 1800)),
      ]);
    }

    const freshDb = readDb();
    const requestedRestId = sanitizeString(req.query?.restaurantId, 60);
    const accessibleRestaurants = freshDb.restaurants.filter((r) =>
      canManageRestaurant(freshDb, r, user!.id)
    );
    const restaurants = accessibleRestaurants.map((r) => {
      const canCfg = hasRestaurantPermission(freshDb, r, user!.id, 'manageSettings');
      const isRestOwner = r.ownerId === user!.id;
      const basePos = r.posConfig || createDefaultPosConfig(r.id);
      return {
        ...r,
        ownerName: freshDb.users.find((u) => u.id === r.ownerId)?.name || '',
        orderCancellationCode: isRestOwner ? r.orderCancellationCode || '0000' : undefined,
        posConfig: canCfg
          ? {
              ...basePos,
              secretKey: isRestOwner ? basePos.secretKey : '••••••••••••••••',
            }
          : undefined,
        kycProfile: isRestOwner ? r.kycProfile : undefined,
        subscriptionStatus: getRestaurantAccessState(r).effectiveStatus,
      };
    });
    const selectedRaw =
      (requestedRestId && accessibleRestaurants.find((r) => r.id === requestedRestId)) ||
      accessibleRestaurants[0] ||
      null;
    const activeRestaurant =
      (selectedRaw && restaurants.find((r) => r.id === selectedRaw.id)) || null;
    const access = selectedRaw ? getRestaurantAccessState(selectedRaw) : null;
    const isOwner = activeRestaurant ? activeRestaurant.ownerId === user.id : true;

    const categories = activeRestaurant
      ? freshDb.categories
          .filter((c) => c.restaurantId === activeRestaurant.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      : [];
    const catRankMap = new Map(categories.map((c, idx) => [c.id, idx]));
    const items = activeRestaurant
      ? freshDb.menuItems
          .filter((i) => i.restaurantId === activeRestaurant.id)
          .sort((a, b) => {
            const rDiff = (catRankMap.get(a.categoryId) ?? 999999) - (catRankMap.get(b.categoryId) ?? 999999);
            if (rDiff !== 0) return rDiff;
            const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
            const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
            if (sa !== sb) return sa - sb;
            return (a.createdAt || '').localeCompare(b.createdAt || '');
          })
      : [];
    const payments = freshDb.payments
      .filter((p) => p.userId === user!.id || (activeRestaurant && p.restaurantId === activeRestaurant.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const tables = activeRestaurant
      ? freshDb.tables.filter((t) => t.restaurantId === activeRestaurant.id)
      : [];
    const orders = activeRestaurant
      ? freshDb.orders
          .filter((o) => o.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const reservations = activeRestaurant
      ? freshDb.reservations
          .filter((r) => r.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const notifications = activeRestaurant
      ? freshDb.notifications
          .filter((n) => n.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const supervisors = activeRestaurant
      ? freshDb.supervisors
          .filter((s) => s.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const waiters = activeRestaurant
      ? freshDb.waiters
          .filter((w) => w.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const drivers = activeRestaurant
      ? (freshDb.drivers || [])
          .filter((d) => d.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const reviews = activeRestaurant
      ? freshDb.reviews
          .filter((rv) => rv.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    const foodFaqs = activeRestaurant
      ? freshDb.foodFaqs
          .filter((fq) => fq.restaurantId === activeRestaurant.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];

    const supervisorPermissions = activeRestaurant
      ? getMemberPermissions(freshDb, activeRestaurant, user.id)
      : null;

    res.json({
      user: toPublicUser(user),
      restaurants,
      activeRestaurant,
      isOwner,
      categories,
      items,
      payments,
      tables,
      orders,
      reservations,
      notifications,
      supervisors,
      supervisorPermissions,
      waiters,
      drivers,
      reviews,
      foodFaqs,
      trialDaysRemaining: access?.daysRemaining ?? 0,
      isSubscriptionExpired: access?.isExpired ?? false,
    });
  });

  // Create an additional restaurant for current authenticated user (7-day trial)
  app.post('/api/restaurant', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const name = sanitizeString(req.body?.name, 80);
    const nameEn = sanitizeString(req.body?.nameEn, 80) || name;
    const currency = sanitizeString(req.body?.currency, 16) || '$';
    const whatsappNumber = sanitizeString(req.body?.whatsappNumber, 32);
    const menuBgColor = isValidHexColor(req.body?.menuBgColor)
      ? req.body.menuBgColor.trim()
      : '#090807';
    const accentTheme = isValidAccentTheme(req.body?.accentTheme) ? req.body.accentTheme : 'gold';

    if (name.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال اسم المطعم (حرفين على الأقل).' });
      return;
    }

    const db = readDb();
    const ownedRestaurants = db.restaurants.filter((r) => r.ownerId === req.auth!.sub);
    const userOwnedCount = ownedRestaurants.length;
    if (userOwnedCount > 0 && ownedRestaurants.every((r) => getRestaurantAccessState(r).isExpired)) {
      res.status(403).json({
        error: 'انتهى اشتراك مطعمك الحالي. قم بتجديد الاشتراك أولاً قبل إضافة مطعم أو فرع جديد.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }
    const allowedBranches =
      userOwnedCount === 0
        ? 15
        : Math.max(...ownedRestaurants.map((r) => getRestaurantPlanCapabilities(r).maxBranches));
    if (userOwnedCount >= allowedBranches) {
      res.status(403).json({
        error: `وصلت للحد الأقصى لعدد المطاعم/الفروع (${allowedBranches}) في باقتك الحالية. قم بالترقية لإضافة فروع جديدة.`,
        upgradeRequired: true,
        recommendedPlan: allowedBranches < 3 ? 'pro' : 'enterprise',
      });
      return;
    }

    const ownerUser = db.users.find((u) => u.id === req.auth!.sub);
    const chosenBusinessType = req.body?.businessType
      ? sanitizeBusinessActivity(req.body.businessType)
      : ownerUser?.businessType || 'general_business';
    const starter = createStarterRestaurantData(req.auth!.sub, name, nameEn, whatsappNumber, chosenBusinessType, {
      ownerFirebaseUid: ownerUser?.firebaseUid || fbSess?.firebaseUid,
      needsProfileSetup: false,
    });
    starter.restaurant.currency = currency;
    starter.restaurant.whatsappNumber = whatsappNumber;
    starter.restaurant.phone = whatsappNumber;
    starter.restaurant.menuBgColor = menuBgColor;
    starter.restaurant.accentTheme = accentTheme;

    await mutateDb((draft) => {
      draft.restaurants.push(starter.restaurant);
      draft.categories.push(...starter.categories);
      draft.menuItems.push(...starter.items);
      draft.tables.push(...starter.tables);
    });

    await awaitCloudSyncBounded(req.auth!.sub, 2200, fbSess?.firebaseUid, fbSess?.idToken);
    res.status(201).json({ restaurant: starter.restaurant });
  });

  // Update restaurant branding, background color, printers, social links & details
  app.patch('/api/restaurant/:id', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id && canManageRestaurant(db, r, req.auth!.sub));
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود أو لا تملك صلاحية تعديله.' });
      return;
    }
    if (req.body?.orderCancellationCode !== undefined && target.ownerId !== req.auth!.sub) {
      res.status(403).json({ error: 'تغيير كود إلغاء الطلبات صلاحية حصرية لمالك المطعم فقط.' });
      return;
    }

    const bodyKeys = Object.keys(req.body || {});
    const isPrinterOnlyUpdate =
      bodyKeys.length > 0 &&
      bodyKeys.every(
        (k) => k === 'printerConfig' || k === 'printers' || k === 'kitchenDepartments'
      );
    if (
      !hasRestaurantPermission(
        db,
        target,
        req.auth!.sub,
        isPrinterOnlyUpdate ? 'managePrinters' : 'manageSettings'
      )
    ) {
      res.status(403).json({ error: 'لا تملك صلاحية تعديل هذا القسم من إعدادات المطعم.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(402).json({
        error: 'انتهت الفترة التجريبية المجانية (7 أيام). يرجى الاشتراك في إحدى الباقات لاستعادة الصلاحيات.',
      });
      return;
    }

    const name = req.body?.name !== undefined ? sanitizeString(req.body.name, 80) : target.name;
    const nameEn = req.body?.nameEn !== undefined ? sanitizeString(req.body.nameEn, 80) : target.nameEn;
    const nextBusinessType =
      req.body?.businessType !== undefined
        ? sanitizeBusinessActivity(req.body.businessType)
        : target.businessType;
    const tagline = req.body?.tagline !== undefined ? sanitizeString(req.body.tagline, 160) : target.tagline;
    const phone = req.body?.phone !== undefined ? sanitizeString(req.body.phone, 32) : target.phone;
    const whatsappNumber =
      req.body?.whatsappNumber !== undefined
        ? sanitizeString(req.body.whatsappNumber, 32)
        : target.whatsappNumber ?? target.phone;
    let email = target.email || '';
    if (req.body?.email !== undefined) {
      const candidateEmail = sanitizeString(req.body.email, 120).toLowerCase();
      if (candidateEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) {
        res.status(400).json({ error: 'صيغة البريد الإلكتروني للمطعم غير صحيحة.' });
        return;
      }
      email = candidateEmail;
    }
    const taxNumber =
      req.body?.taxNumber !== undefined ? sanitizeString(req.body.taxNumber, 40) : target.taxNumber || '';
    const currency = req.body?.currency !== undefined ? sanitizeString(req.body.currency, 16) : target.currency;
    const accentTheme = isValidAccentTheme(req.body?.accentTheme) ? req.body.accentTheme : target.accentTheme;
    const menuBgColor = isValidHexColor(req.body?.menuBgColor)
      ? req.body.menuBgColor.trim()
      : target.menuBgColor || '#090807';
    const menuTextColor =
      req.body?.menuTextColor === ''
        ? ''
        : isValidHexColor(req.body?.menuTextColor)
        ? req.body.menuTextColor.trim()
        : target.menuTextColor || '';
    const menuPriceColor =
      req.body?.menuPriceColor === ''
        ? ''
        : isValidHexColor(req.body?.menuPriceColor)
        ? req.body.menuPriceColor.trim()
        : target.menuPriceColor || '';
    const menuDescColor =
      req.body?.menuDescColor === ''
        ? ''
        : isValidHexColor(req.body?.menuDescColor)
        ? req.body.menuDescColor.trim()
        : target.menuDescColor || '';
    const workingHours =
      req.body?.workingHours !== undefined
        ? sanitizeString(req.body.workingHours, 160)
        : target.workingHours || '';
    const aboutText =
      req.body?.aboutText !== undefined
        ? sanitizeString(req.body.aboutText, 400)
        : target.aboutText || '';
    const address =
      req.body?.address !== undefined
        ? sanitizeString(req.body.address, 220)
        : target.address || '';

    let locationLat = target.locationLat;
    let locationLng = target.locationLng;
    if (req.body?.locationLat === null || req.body?.locationLng === null) {
      locationLat = undefined;
      locationLng = undefined;
    } else if (req.body?.locationLat !== undefined && req.body?.locationLng !== undefined) {
      const latNum = Number(req.body.locationLat);
      const lngNum = Number(req.body.locationLng);
      if (
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        latNum >= -90 &&
        latNum <= 90 &&
        lngNum >= -180 &&
        lngNum <= 180
      ) {
        locationLat = Number(latNum.toFixed(6));
        locationLng = Number(lngNum.toFixed(6));
      }
    }

    let googleMapsUrl = target.googleMapsUrl || '';
    if (req.body?.googleMapsUrl !== undefined) {
      const rawMapsUrl = sanitizeString(req.body.googleMapsUrl, 400);
      googleMapsUrl = rawMapsUrl && isSafeHttpUrl(rawMapsUrl) ? rawMapsUrl : '';
    } else if (locationLat !== undefined && locationLng !== undefined) {
      googleMapsUrl = `https://www.google.com/maps?q=${locationLat},${locationLng}`;
    }

    const defaultDriverName =
      req.body?.defaultDriverName !== undefined
        ? sanitizeString(req.body.defaultDriverName, 80)
        : target.defaultDriverName || '';
    const defaultDriverPhone =
      req.body?.defaultDriverPhone !== undefined
        ? sanitizeString(req.body.defaultDriverPhone, 32)
        : target.defaultDriverPhone || '';
    const allowDelivery =
      typeof req.body?.allowDelivery === 'boolean'
        ? req.body.allowDelivery
        : target.allowDelivery !== false;
    const rawDeliveryFee =
      req.body?.deliveryFee !== undefined ? Number(req.body.deliveryFee) : target.deliveryFee;
    const deliveryFee =
      typeof rawDeliveryFee === 'number' && Number.isFinite(rawDeliveryFee)
        ? Number(Math.min(10000, Math.max(0, rawDeliveryFee)).toFixed(2))
        : typeof target.deliveryFee === 'number' && Number.isFinite(target.deliveryFee)
        ? Number(Math.max(0, target.deliveryFee).toFixed(2))
        : 0;
    const freeDelivery =
      typeof req.body?.freeDelivery === 'boolean'
        ? req.body.freeDelivery
        : typeof target.freeDelivery === 'boolean'
        ? target.freeDelivery
        : deliveryFee <= 0;
    const allowPickup =
      typeof req.body?.allowPickup === 'boolean'
        ? req.body.allowPickup
        : target.allowPickup !== false;
    const allowDineIn =
      typeof req.body?.allowDineIn === 'boolean'
        ? req.body.allowDineIn
        : target.allowDineIn !== false;
    const allowCustomerReviews =
      typeof req.body?.allowCustomerReviews === 'boolean'
        ? req.body.allowCustomerReviews
        : target.allowCustomerReviews !== false;
    const allowFoodQuestions =
      typeof req.body?.allowFoodQuestions === 'boolean'
        ? req.body.allowFoodQuestions
        : target.allowFoodQuestions !== false;
    const orderAcceptanceMode =
      req.body?.orderAcceptanceMode === 'auto' || req.body?.orderAcceptanceMode === 'manual'
        ? req.body.orderAcceptanceMode
        : target.orderAcceptanceMode === 'auto'
        ? 'auto'
        : 'manual';
    const orderNumberMode: OrderNumberMode =
      req.body?.orderNumberMode === 'sequential' || req.body?.orderNumberMode === 'random'
        ? req.body.orderNumberMode
        : target.orderNumberMode === 'sequential'
        ? 'sequential'
        : 'random';

    const rawSocial = (req.body?.socialLinks || {}) as Partial<RestaurantSocialLinks>;
    const currentSocial = target.socialLinks || {};
    const nextSocial: RestaurantSocialLinks = {
      telegram:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('telegram', rawSocial.telegram) ?? currentSocial.telegram
          : currentSocial.telegram,
      facebook:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('facebook', rawSocial.facebook) ?? currentSocial.facebook
          : currentSocial.facebook,
      instagram:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('instagram', rawSocial.instagram) ?? currentSocial.instagram
          : currentSocial.instagram,
      tiktok:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('tiktok', rawSocial.tiktok) ?? currentSocial.tiktok
          : currentSocial.tiktok,
      x:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('x', rawSocial.x) ?? currentSocial.x
          : currentSocial.x,
      snapchat:
        req.body?.socialLinks !== undefined
          ? normalizeSocialUrl('snapchat', rawSocial.snapchat) ?? currentSocial.snapchat
          : currentSocial.snapchat,
    };

    const logoUrl =
      req.body?.logoUrl !== undefined && isSafeImageUrl(req.body.logoUrl)
        ? normalizeOrPersistImageUrl(req.body.logoUrl).url
        : target.logoUrl;
    const coverImageUrl =
      req.body?.coverImageUrl !== undefined && isSafeImageUrl(req.body.coverImageUrl)
        ? normalizeOrPersistImageUrl(req.body.coverImageUrl).url
        : target.coverImageUrl || '';

    const sanitizePrinterPayload = (
      rawP: Partial<PrinterConfig>,
      fallback: PrinterConfig,
      idx: number
    ): PrinterConfig => {
      const conn =
        rawP.connectionType === 'network' ||
        rawP.connectionType === 'bridge' ||
        rawP.connectionType === 'usb' ||
        rawP.connectionType === 'serial' ||
        rawP.connectionType === 'system'
          ? rawP.connectionType
          : fallback.connectionType;
      const paper = rawP.paperWidth === '58mm' || rawP.paperWidth === '80mm'
        ? rawP.paperWidth
        : fallback.paperWidth;
      const fontSize =
        rawP.fontSize === 'small' || rawP.fontSize === 'medium' || rawP.fontSize === 'large'
          ? rawP.fontSize
          : fallback.fontSize || 'medium';
      const copiesNum = Number(rawP.copies);
      const copies = Number.isFinite(copiesNum) ? Math.min(5, Math.max(1, Math.round(copiesNum))) : fallback.copies;
      const portNum = Number(rawP.port);
      const port = Number.isFinite(portNum) && portNum >= 1 && portNum <= 65535
        ? Math.round(portNum)
        : fallback.port || 9100;
      const ipAddress =
        rawP.ipAddress !== undefined
          ? sanitizeString(rawP.ipAddress, 64)
          : fallback.ipAddress || '';
      const useLocalBridge =
        typeof rawP.useLocalBridge === 'boolean'
          ? rawP.useLocalBridge
          : fallback.useLocalBridge !== false;
      const bridgeUrl =
        rawP.bridgeUrl !== undefined
          ? sanitizeString(rawP.bridgeUrl, 160) || 'http://127.0.0.1:9191'
          : fallback.bridgeUrl || 'http://127.0.0.1:9191';
      const baudNum = Number(rawP.serialBaudRate);
      const serialBaudRate =
        baudNum === 9600 || baudNum === 19200 || baudNum === 38400 || baudNum === 57600 || baudNum === 115200
          ? baudNum
          : fallback.serialBaudRate || 9600;
      const usbVendorId =
        typeof rawP.usbVendorId === 'number' && Number.isFinite(rawP.usbVendorId) && rawP.usbVendorId > 0
          ? Math.round(rawP.usbVendorId)
          : rawP.usbVendorId === undefined
          ? fallback.usbVendorId
          : undefined;
      const usbProductId =
        typeof rawP.usbProductId === 'number' && Number.isFinite(rawP.usbProductId) && rawP.usbProductId > 0
          ? Math.round(rawP.usbProductId)
          : rawP.usbProductId === undefined
          ? fallback.usbProductId
          : undefined;
      const categoryIds = Array.isArray(rawP.categoryIds)
        ? Array.from(
            new Set(
              rawP.categoryIds
                .map((cid) => sanitizeString(cid, 60))
                .filter((cid) => cid.length > 0)
            )
          ).slice(0, 50)
        : fallback.categoryIds || [];
      const validOrderTypes = new Set<FulfillmentType>(['delivery', 'pickup', 'dine_in']);
      const orderTypes: FulfillmentType[] = Array.isArray(rawP.orderTypes)
        ? Array.from(
            new Set(rawP.orderTypes.filter((ot): ot is FulfillmentType => validOrderTypes.has(ot as FulfillmentType)))
          )
        : fallback.orderTypes && fallback.orderTypes.length > 0
        ? fallback.orderTypes
        : ['delivery', 'pickup', 'dine_in'];
      const printTrigger: PrinterTriggerMode =
        rawP.printTrigger === 'on_create' ||
        rawP.printTrigger === 'on_accept' ||
        rawP.printTrigger === 'manual'
          ? rawP.printTrigger
          : fallback.printTrigger || 'on_accept';
      const cashierPrintMode: 'auto_on_accept' | 'manual_click' =
        rawP.cashierPrintMode === 'manual_click'
          ? 'manual_click'
          : rawP.cashierPrintMode === 'auto_on_accept'
          ? 'auto_on_accept'
          : fallback.cashierPrintMode || (printTrigger === 'manual' ? 'manual_click' : 'auto_on_accept');

      return {
        id: sanitizeString(rawP.id, 60) || fallback.id || `prt_${idx + 1}`,
        registered: typeof rawP.registered === 'boolean' ? rawP.registered : fallback.registered,
        printerName:
          rawP.printerName !== undefined
            ? sanitizeString(rawP.printerName, 80)
            : fallback.printerName,
        connectionType: conn,
        paperWidth: paper,
        fontSize,
        autoPrintNewOrders:
          typeof rawP.autoPrintNewOrders === 'boolean'
            ? rawP.autoPrintNewOrders
            : fallback.autoPrintNewOrders,
        autoCut: typeof rawP.autoCut === 'boolean' ? rawP.autoCut : fallback.autoCut,
        copies,
        isPrimary: typeof rawP.isPrimary === 'boolean' ? rawP.isPrimary : idx === 0,
        categoryIds,
        orderTypes,
        printTrigger,
        cashierPrintMode,
        headerNote:
          rawP.headerNote !== undefined
            ? sanitizeString(rawP.headerNote, 140)
            : fallback.headerNote || '',
        footerNote:
          rawP.footerNote !== undefined
            ? sanitizeString(rawP.footerNote, 140)
            : fallback.footerNote ?? '',
        showHeaderNote:
          typeof rawP.showHeaderNote === 'boolean'
            ? rawP.showHeaderNote
            : fallback.showHeaderNote !== false,
        showFooterNote:
          typeof rawP.showFooterNote === 'boolean'
            ? rawP.showFooterNote
            : fallback.showFooterNote !== false,
        showRestaurantPhone:
          typeof rawP.showRestaurantPhone === 'boolean'
            ? rawP.showRestaurantPhone
            : fallback.showRestaurantPhone !== false,
        showRestaurantAddress:
          typeof rawP.showRestaurantAddress === 'boolean'
            ? rawP.showRestaurantAddress
            : fallback.showRestaurantAddress !== false,
        showCustomerPhone:
          typeof rawP.showCustomerPhone === 'boolean'
            ? rawP.showCustomerPhone
            : fallback.showCustomerPhone !== false,
        showOrderBarcode:
          typeof rawP.showOrderBarcode === 'boolean'
            ? rawP.showOrderBarcode
            : fallback.showOrderBarcode !== false,
        showItemPrices:
          typeof rawP.showItemPrices === 'boolean'
            ? rawP.showItemPrices
            : fallback.showItemPrices !== false,
        showRestaurantLogo:
          typeof rawP.showRestaurantLogo === 'boolean'
            ? rawP.showRestaurantLogo
            : fallback.showRestaurantLogo !== false,
        ticketMode:
          rawP.ticketMode === 'kitchen'
            ? 'kitchen'
            : rawP.ticketMode === 'customer'
            ? 'customer'
            : fallback.ticketMode || (rawP.showItemPrices === false ? 'kitchen' : 'customer'),
        ipAddress,
        port,
        useLocalBridge,
        bridgeUrl,
        usbVendorId,
        usbProductId,
        serialBaudRate,
      };
    };

    let nextPrinterConfig: PrinterConfig = target.printerConfig || createDefaultPrinterConfig();
    if (req.body?.printerConfig && typeof req.body.printerConfig === 'object') {
      nextPrinterConfig = sanitizePrinterPayload(
        req.body.printerConfig as Partial<PrinterConfig>,
        nextPrinterConfig,
        0
      );
    }

    let nextPrinters: PrinterConfig[] = Array.isArray(target.printers) ? target.printers : [];
    if (Array.isArray(req.body?.printers)) {
      nextPrinters = (req.body.printers as Array<Partial<PrinterConfig>>)
        .slice(0, 12)
        .map((p, idx) => sanitizePrinterPayload(p || {}, createDefaultPrinterConfig(), idx));
      if (nextPrinters.length > 0) {
        nextPrinterConfig = nextPrinters.find((p) => p.isPrimary) || nextPrinters[0];
      }
    } else if (req.body?.printerConfig && typeof req.body.printerConfig === 'object') {
      const idx = nextPrinters.findIndex((p) => p.id === nextPrinterConfig.id || p.isPrimary);
      if (idx >= 0) {
        nextPrinters = nextPrinters.map((p, i) => (i === idx ? nextPrinterConfig : p));
      } else if (nextPrinterConfig.registered) {
        nextPrinters = [nextPrinterConfig, ...nextPrinters];
      }
    }

    const caps = getRestaurantPlanCapabilities(target);
    const anyPrinterEnabled =
      nextPrinterConfig.registered ||
      nextPrinterConfig.autoPrintNewOrders ||
      nextPrinters.some((p) => p.registered || p.autoPrintNewOrders);

    const isModifyingPrintersOrDepts =
      req.body?.printerConfig !== undefined ||
      req.body?.printers !== undefined ||
      req.body?.kitchenDepartments !== undefined;

    if (
      isModifyingPrintersOrDepts &&
      !caps.canUseThermalPrinter &&
      (anyPrinterEnabled ||
        (Array.isArray(req.body?.kitchenDepartments) && req.body.kitchenDepartments.length > 0))
    ) {
      res.status(403).json({
        error:
          'تسجيل الطابعات وأقسام الطباعة مقفل في الفترة التجريبية — اشترك في أي باقة ($9.99 أو $14.99 أو $19.99) لتفعيل الطابعات فوراً.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const activePrintersCount = nextPrinters.filter((p) => p.registered).length;
    if (!caps.canUseMultiPrinter && (nextPrinters.length > 1 || activePrintersCount > 1)) {
      res.status(403).json({
        error: 'الباقة الأساسية ($9.99) تدعم طابعة كاشير واحدة فقط. قم بالترقية للباقة الاحترافية ($14.99) لإضافة طابعات أقسام متعددة.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    let nextOrderCancellationCode = target.orderCancellationCode || '0000';
    if (req.body?.orderCancellationCode !== undefined) {
      const rawCode = sanitizeString(req.body.orderCancellationCode, 16);
      if (rawCode.length < 3) {
        res.status(400).json({ error: 'كود إلغاء الطلبات يجب أن يتكون من 3 إلى 16 خانات على الأقل.' });
        return;
      }
      nextOrderCancellationCode = rawCode;
    }

    let nextKitchenDepartments: KitchenDepartment[] = Array.isArray(target.kitchenDepartments)
      ? target.kitchenDepartments
      : [];
    if (Array.isArray(req.body?.kitchenDepartments)) {
      nextKitchenDepartments = (req.body.kitchenDepartments as Array<Partial<KitchenDepartment>>)
        .slice(0, 20)
        .map((rawD, idx) => {
          const deptName = sanitizeString(rawD?.name, 80) || `قسم ${idx + 1}`;
          const deptNameEn = sanitizeString(rawD?.nameEn, 80) || deptName;
          const deptPortRaw = Number(rawD?.port);
          const deptPort =
            Number.isFinite(deptPortRaw) && deptPortRaw >= 1 && deptPortRaw <= 65535
              ? Math.round(deptPortRaw)
              : 9100;
          const deptCopiesRaw = Number(rawD?.copies);
          const deptCopies = Number.isFinite(deptCopiesRaw)
            ? Math.min(5, Math.max(1, Math.round(deptCopiesRaw)))
            : 1;
          const deptIp = sanitizeString(rawD?.ipAddress, 64) || undefined;
          const cleanCategoryIds = Array.isArray(rawD?.categoryIds)
            ? Array.from(
                new Set(
                  rawD.categoryIds
                    .map((cid) => sanitizeString(cid, 60))
                    .filter((cid) => cid.length > 0)
                )
              ).slice(0, 50)
            : [];
          return {
            id: sanitizeString(rawD?.id, 60) || `dept_${crypto.randomUUID().slice(0, 8)}`,
            name: deptName,
            nameEn: deptNameEn,
            printerName: sanitizeString(rawD?.printerName, 100) || deptName,
            ipAddress: deptIp,
            port: deptPort,
            paperWidth: rawD?.paperWidth === '58mm' ? '58mm' : '80mm',
            copies: deptCopies,
            ticketMode: rawD?.ticketMode === 'customer' || rawD?.isCashier ? 'customer' : 'kitchen',
            isCashier: Boolean(rawD?.isCashier),
            autoPrint: rawD?.autoPrint !== false,
            categoryIds: cleanCategoryIds,
            enabled: rawD?.enabled !== false,
            sortOrder: typeof rawD?.sortOrder === 'number' ? rawD.sortOrder : idx + 1,
          };
        });
    }

    if (!name) {
      res.status(400).json({ error: 'اسم المطعم مطلوب.' });
      return;
    }

    const updated = await mutateDb((draft) => {
      const r = draft.restaurants.find((x) => x.id === id)!;
      r.needsProfileSetup = false;
      r.name = name;
      r.nameEn = nameEn || name;
      if (nextBusinessType) {
        r.businessType = nextBusinessType;
        if (r.ownerId === req.auth!.sub) {
          const ownerDraft = draft.users.find((u) => u.id === req.auth!.sub);
          if (ownerDraft) ownerDraft.businessType = nextBusinessType;
        }
      }
      r.tagline = tagline;
      r.phone = phone;
      r.whatsappNumber = whatsappNumber;
      r.email = email;
      r.taxNumber = taxNumber;
      r.currency = currency || '$';
      r.accentTheme = accentTheme;
      r.menuBgColor = menuBgColor;
      r.menuTextColor = menuTextColor;
      r.menuPriceColor = menuPriceColor;
      r.menuDescColor = menuDescColor;
      r.workingHours = workingHours;
      r.aboutText = aboutText;
      r.address = address;
      r.locationLat = locationLat;
      r.locationLng = locationLng;
      r.googleMapsUrl = googleMapsUrl;
      r.defaultDriverName = defaultDriverName;
      r.defaultDriverPhone = defaultDriverPhone;
      r.allowDelivery = allowDelivery;
      r.deliveryFee = deliveryFee;
      r.freeDelivery = freeDelivery;
      r.allowPickup = allowPickup;
      r.allowDineIn = allowDineIn;
      r.allowCustomerReviews = allowCustomerReviews;
      r.allowFoodQuestions = allowFoodQuestions;
      r.orderAcceptanceMode = orderAcceptanceMode;
      r.orderNumberMode = orderNumberMode;
      r.printerConfig = nextPrinterConfig;
      r.printers = nextPrinters;
      r.kitchenDepartments = nextKitchenDepartments;
      if (Array.isArray(req.body?.kitchenDepartments)) {
        const validDeptIds = new Set(nextKitchenDepartments.map((d) => d.id));
        const syncCategoryLinks = req.body?.syncCategoryLinks === true;
        for (const cat of draft.categories) {
          if (cat.restaurantId !== id) continue;
          if (cat.kitchenDepartmentId && !validDeptIds.has(cat.kitchenDepartmentId)) {
            cat.kitchenDepartmentId = undefined;
          } else if (syncCategoryLinks && cat.kitchenDepartmentId) {
            const linkedDept = nextKitchenDepartments.find((d) => d.id === cat.kitchenDepartmentId);
            if (!linkedDept || !linkedDept.categoryIds.includes(cat.id)) {
              cat.kitchenDepartmentId = undefined;
            }
          }
        }
        for (const item of draft.menuItems) {
          if (item.restaurantId !== id) continue;
          if (item.kitchenDepartmentId && !validDeptIds.has(item.kitchenDepartmentId)) {
            item.kitchenDepartmentId = undefined;
          }
        }
      }
      r.orderCancellationCode = nextOrderCancellationCode;
      r.socialLinks = nextSocial;
      r.logoUrl = logoUrl || '/assets/aistudio/1795612252867_04bc7e00.jpg';
      r.coverImageUrl = coverImageUrl;
      return r;
    });

    await awaitCloudSyncBounded(
      updated.ownerId,
      2000,
      updated.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      updated.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );

    res.json({
      restaurant: {
        ...updated,
        orderCancellationCode:
          updated.ownerId === req.auth!.sub ? updated.orderCancellationCode || '0000' : undefined,
      },
    });
  });

  // Reply to or toggle visibility of a customer review
  app.patch('/api/restaurant/:id/reviews/:reviewId', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const reviewId = sanitizeString(req.params.reviewId, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (!hasRestaurantPermission(db, target, req.auth!.sub, 'manageOrders') &&
        !hasRestaurantPermission(db, target, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'ليست لديك صلاحية إدارة تقييمات العملاء.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف إدارة تقييمات العملاء حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const updated = await mutateDb((draft) => {
      const rv = draft.reviews.find((x) => x.id === reviewId && x.restaurantId === id);
      if (!rv) return null;
      if (req.body?.ownerReply !== undefined) {
        const cleanReply = sanitizeString(req.body.ownerReply, 500);
        rv.ownerReply = cleanReply || undefined;
        rv.repliedAt = cleanReply ? new Date().toISOString() : undefined;
      }
      if (typeof req.body?.visible === 'boolean') {
        rv.visible = req.body.visible;
      }
      return rv;
    });

    if (!updated) {
      res.status(404).json({ error: 'التقييم غير موجود.' });
      return;
    }
    scheduleCloudSyncForUser(target.ownerId);
    res.json({ review: updated });
  });

  app.delete('/api/restaurant/:id/reviews/:reviewId', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const reviewId = sanitizeString(req.params.reviewId, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (!hasRestaurantPermission(db, target, req.auth!.sub, 'manageSettings') && target.ownerId !== req.auth!.sub) {
      res.status(403).json({ error: 'ليست لديك صلاحية حذف التقييم.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف حذف أو تعديل التقييمات حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const removed = await mutateDb((draft) => {
      const idx = draft.reviews.findIndex((x) => x.id === reviewId && x.restaurantId === id);
      if (idx === -1) return false;
      draft.reviews.splice(idx, 1);
      return true;
    });
    if (!removed) {
      res.status(404).json({ error: 'التقييم غير موجود.' });
      return;
    }
    scheduleCloudSyncForUser(target.ownerId);
    res.json({ ok: true });
  });

  // Create owner Food FAQ item directly
  app.post('/api/restaurant/:id/faqs', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (!hasRestaurantPermission(db, target, req.auth!.sub, 'manageMenu') &&
        !hasRestaurantPermission(db, target, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'ليست لديك صلاحية إضافة أسئلة شائعة للمنيو.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف إضافة الأسئلة الشائعة حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const question = sanitizeString(req.body?.question, 300);
    const answer = sanitizeString(req.body?.answer, 600);
    if (question.length < 4 || answer.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال السؤال والإجابة بشكل واضح.' });
      return;
    }

    const now = new Date().toISOString();
    const faqItem: FoodFaqItem = {
      id: `faq_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: id,
      question,
      answer,
      source: 'owner',
      answered: true,
      visible: true,
      createdAt: now,
      answeredAt: now,
    };
    await mutateDb((draft) => {
      draft.foodFaqs.push(faqItem);
    });
    scheduleCloudSyncForUser(target.ownerId);
    res.status(201).json({ faqItem });
  });

  // Answer customer food question or edit FAQ item
  app.patch('/api/restaurant/:id/faqs/:faqId', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const faqId = sanitizeString(req.params.faqId, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (!hasRestaurantPermission(db, target, req.auth!.sub, 'manageMenu') &&
        !hasRestaurantPermission(db, target, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل الأسئلة الشائعة.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل الأسئلة الشائعة حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const updated = await mutateDb((draft) => {
      const fq = draft.foodFaqs.find((x) => x.id === faqId && x.restaurantId === id);
      if (!fq) return null;
      if (req.body?.question !== undefined) {
        const q = sanitizeString(req.body.question, 300);
        if (q.length >= 4) fq.question = q;
      }
      if (req.body?.answer !== undefined) {
        const ans = sanitizeString(req.body.answer, 600);
        fq.answer = ans;
        fq.answered = ans.length > 0;
        fq.answeredAt = ans.length > 0 ? new Date().toISOString() : undefined;
      }
      if (typeof req.body?.visible === 'boolean') {
        fq.visible = req.body.visible;
      }
      return fq;
    });

    if (!updated) {
      res.status(404).json({ error: 'السؤال غير موجود.' });
      return;
    }
    scheduleCloudSyncForUser(target.ownerId);
    res.json({ faqItem: updated });
  });

  app.delete('/api/restaurant/:id/faqs/:faqId', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const faqId = sanitizeString(req.params.faqId, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (!hasRestaurantPermission(db, target, req.auth!.sub, 'manageMenu') &&
        !hasRestaurantPermission(db, target, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'ليست لديك صلاحية حذف هذا السؤال.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف حذف الأسئلة الشائعة حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const removed = await mutateDb((draft) => {
      const idx = draft.foodFaqs.findIndex((x) => x.id === faqId && x.restaurantId === id);
      if (idx === -1) return false;
      draft.foodFaqs.splice(idx, 1);
      return true;
    });
    if (!removed) {
      res.status(404).json({ error: 'السؤال غير موجود.' });
      return;
    }
    scheduleCloudSyncForUser(target.ownerId);
    res.json({ ok: true });
  });

  // Owner-only Change / Reset Order Cancellation PIN using Old PIN -> New PIN
  app.post('/api/restaurant/:id/change-cancel-code', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const oldCode = sanitizeString(req.body?.oldCode, 32).trim();
    const newCode = sanitizeString(req.body?.newCode, 32).trim();

    if (!oldCode || !newCode) {
      res.status(400).json({ error: 'يرجى إدخال الكود القديم والكود الجديد.' });
      return;
    }
    if (newCode.length < 3 || newCode.length > 16) {
      res.status(400).json({ error: 'يجب أن يكون كود إلغاء الطلبات الجديد من 3 إلى 16 خانة.' });
      return;
    }

    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (target.ownerId !== req.auth!.sub) {
      res.status(403).json({ error: 'تغيير كود إلغاء الطلبات متاح لمالك المطعم الأصلي حصراً.' });
      return;
    }
    if (getRestaurantAccessState(target).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل إعدادات الحماية حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const expectedOld = (target.orderCancellationCode || '0000').trim();
    if (oldCode !== expectedOld) {
      res.status(403).json({ error: 'كود إلغاء الطلبات القديم غير صحيح.' });
      return;
    }

    const updated = await mutateDb((draft) => {
      const r = draft.restaurants.find((x) => x.id === id)!;
      r.orderCancellationCode = newCode;
      return r;
    });

    scheduleCloudSyncForUser(updated.ownerId);
    res.json({
      restaurant: {
        ...updated,
        orderCancellationCode: updated.orderCancellationCode || '0000',
      },
    });
  });

  function normalizeRestaurantCategorySortOrders(draft: DatabaseSchema, restaurantId: string): MenuCategory[] {
    const restCats = draft.categories
      .filter((c) => c.restaurantId === restaurantId)
      .sort((a, b) => {
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
    restCats.forEach((c, idx) => {
      c.sortOrder = idx + 1;
    });
    return restCats;
  }

  function moveCategoryToPosition(
    draft: DatabaseSchema,
    restaurantId: string,
    categoryId: string,
    targetPosition: number
  ): MenuCategory[] {
    const sorted = normalizeRestaurantCategorySortOrders(draft, restaurantId);
    const idx = sorted.findIndex((c) => c.id === categoryId);
    if (idx === -1) return sorted;
    const [moved] = sorted.splice(idx, 1);
    const clampedIndex = Math.max(0, Math.min(sorted.length, Math.round(targetPosition) - 1));
    sorted.splice(clampedIndex, 0, moved);
    sorted.forEach((c, pos) => {
      c.sortOrder = pos + 1;
    });
    return sorted;
  }

  function normalizeCategoryItemSortOrders(
    draft: DatabaseSchema,
    restaurantId: string,
    categoryId: string
  ): MenuItem[] {
    const catItems = draft.menuItems
      .filter((i) => i.restaurantId === restaurantId && i.categoryId === categoryId)
      .sort((a, b) => {
        const sa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : 999999;
        const sb = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : 999999;
        if (sa !== sb) return sa - sb;
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      });
    catItems.forEach((i, idx) => {
      i.sortOrder = idx + 1;
    });
    return catItems;
  }

  function moveItemToPosition(
    draft: DatabaseSchema,
    restaurantId: string,
    categoryId: string,
    itemId: string,
    targetPosition: number
  ): MenuItem[] {
    const sorted = normalizeCategoryItemSortOrders(draft, restaurantId, categoryId);
    const idx = sorted.findIndex((i) => i.id === itemId);
    if (idx === -1) return sorted;
    const [moved] = sorted.splice(idx, 1);
    const clampedIndex = Math.max(0, Math.min(sorted.length, Math.round(targetPosition) - 1));
    sorted.splice(clampedIndex, 0, moved);
    sorted.forEach((i, pos) => {
      i.sortOrder = pos + 1;
    });
    return sorted;
  }

  // Categories CRUD & Explicit Ordering
  app.post('/api/categories', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const rawName = sanitizeString(req.body?.name, 80);
    const rawNameEn = sanitizeString(req.body?.nameEn, 80);

    if (!restaurantId || !rawName) {
      res.status(400).json({ error: 'اسم التصنيف ومعرف المطعم مطلوبان.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بإضافة تصنيف لهذا المطعم.' });
      return;
    }

    const access = getRestaurantAccessState(rest);
    if (access.isExpired) {
      res.status(402).json({
        error: 'انتهت الفترة التجريبية المجانية (7 أيام). اشترك الآن لإضافة التصنيفات وتفعيل كامل المنيو.',
      });
      return;
    }

    const caps = getRestaurantPlanCapabilities(rest);
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === caps.effectiveTier) || SUBSCRIPTION_PLANS[0];
    const currentCount = db.categories.filter((c) => c.restaurantId === rest.id).length;
    if (caps.maxCategories !== -1 && currentCount >= caps.maxCategories) {
      const nextPlanId: PlanId = access.isTrial
        ? 'starter'
        : caps.effectiveTier === 'starter'
        ? 'pro'
        : 'enterprise';
      res.status(403).json({
        error: access.isTrial
          ? `وصلت للحد الأقصى للأقسام (${caps.maxCategories} أقسام) في التجربة المجانية. اشترك في الباقة الأساسية (7 أقسام) أو الاحترافية (9 أقسام) أو باقة الأعمال السنوية (أقسام وأصناف بلا حدود).`
          : `وصلت للحد الأقصى للأقسام (${caps.maxCategories} أقسام) في ${plan.nameAr}. قم بالترقية لإضافة أقسام جديدة (أو اختر باقة الأعمال السنوية لأقسام وأصناف بلا حدود).`,
        upgradeRequired: true,
        recommendedPlan: nextPlanId,
      });
      return;
    }

    const translatedCatName = await resolveBilingualPair(rawName, rawNameEn);
    const name = translatedCatName.ar || rawName;
    const nameEn = translatedCatName.en || rawNameEn || rawName;

    const rawDeptId = sanitizeString(req.body?.kitchenDepartmentId, 60);
    const kitchenDepartmentId =
      rawDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawDeptId)
        ? rawDeptId
        : undefined;

    const requestedSortRaw = Number(req.body?.sortOrder);
    const desiredPos =
      Number.isFinite(requestedSortRaw) && requestedSortRaw >= 1
        ? Math.min(currentCount + 1, Math.max(1, Math.round(requestedSortRaw)))
        : currentCount + 1;

    const category: MenuCategory = {
      id: `cat_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      name,
      nameEn,
      kitchenDepartmentId,
      sortOrder: currentCount + 1,
      createdAt: new Date().toISOString(),
    };

    const sortedCategories = await mutateDb((draft) => {
      draft.categories.push(category);
      if (desiredPos <= currentCount) {
        return moveCategoryToPosition(draft, rest.id, category.id, desiredPos);
      }
      return normalizeRestaurantCategorySortOrders(draft, rest.id);
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    const savedCategory = sortedCategories.find((c) => c.id === category.id) || category;
    res.status(201).json({ category: savedCategory, categories: sortedCategories });
  });

  app.post('/api/categories/reorder', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const rawOrderedIds: unknown[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const orderedIds = rawOrderedIds
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());

    if (!restaurantId || orderedIds.length === 0) {
      res.status(400).json({ error: 'بيانات ترتيب الأقسام غير مكتملة.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بترتيب أقسام هذا المطعم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة التعديل.' });
      return;
    }

    const sortedCategories = await mutateDb((draft) => {
      const restCats = normalizeRestaurantCategorySortOrders(draft, rest.id);
      const rankMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => {
        if (!rankMap.has(id)) rankMap.set(id, idx);
      });
      const reordered = [...restCats].sort((a, b) => {
        const ra = rankMap.has(a.id) ? rankMap.get(a.id)! : 999999;
        const rb = rankMap.has(b.id) ? rankMap.get(b.id)! : 999999;
        if (ra !== rb) return ra - rb;
        return a.sortOrder - b.sortOrder;
      });
      reordered.forEach((cat, idx) => {
        cat.sortOrder = idx + 1;
      });
      return reordered;
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ categories: sortedCategories });
  });

  app.patch('/api/categories/:id', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const id = sanitizeString(req.params.id, 60);
    const hasNameField = req.body?.name !== undefined;
    const rawName = hasNameField ? sanitizeString(req.body?.name, 80) : '';
    const rawNameEn = sanitizeString(req.body?.nameEn, 80);
    const hasSortOrderField = req.body?.sortOrder !== undefined;
    const nextSortOrderNum = hasSortOrderField ? Number(req.body?.sortOrder) : NaN;

    if (!id || (hasNameField && !rawName && !hasSortOrderField)) {
      res.status(400).json({ error: 'اسم القسم مطلوب.' });
      return;
    }

    const db = readDb();
    const cat = db.categories.find((c) => c.id === id);
    if (!cat) {
      res.status(404).json({ error: 'التصنيف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === cat.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل هذا التصنيف.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة التعديل.' });
      return;
    }

    const effectiveRawName = rawName || cat.name;
    const translatedCatName = hasNameField
      ? await resolveBilingualPair(effectiveRawName, rawNameEn)
      : { ar: cat.name, en: cat.nameEn };
    const name = translatedCatName.ar || effectiveRawName;
    const nameEn = translatedCatName.en || rawNameEn || cat.nameEn || effectiveRawName;

    const hasDeptField = req.body?.kitchenDepartmentId !== undefined;
    const rawDeptId = hasDeptField ? sanitizeString(req.body.kitchenDepartmentId, 60) : '';
    const nextDeptId = hasDeptField
      ? rawDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawDeptId)
        ? rawDeptId
        : undefined
      : cat.kitchenDepartmentId;

    let updated: MenuCategory | null = null;
    const sortedCategories = await mutateDb((draft) => {
      const target = draft.categories.find((c) => c.id === id);
      if (target) {
        if (hasNameField) {
          target.name = name;
          target.nameEn = nameEn;
        }
        if (hasDeptField) target.kitchenDepartmentId = nextDeptId;
      }
      const nextList =
        hasSortOrderField && Number.isFinite(nextSortOrderNum) && nextSortOrderNum >= 1
          ? moveCategoryToPosition(draft, rest.id, id, nextSortOrderNum)
          : normalizeRestaurantCategorySortOrders(draft, rest.id);
      updated = nextList.find((c) => c.id === id) || draft.categories.find((c) => c.id === id) || null;
      return nextList;
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ category: updated, categories: sortedCategories });
  });

  app.delete('/api/categories/:id', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const cat = db.categories.find((c) => c.id === id);
    if (!cat) {
      res.status(404).json({ error: 'التصنيف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === cat.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا التصنيف.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة التعديل.' });
      return;
    }

    await mutateDb((draft) => {
      draft.categories = draft.categories.filter((c) => c.id !== id);
      draft.menuItems = draft.menuItems.filter((i) => i.categoryId !== id);
      normalizeRestaurantCategorySortOrders(draft, rest.id);
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ deleted: true });
  });

  // Menu Items CRUD
  app.post('/api/items', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const categoryId = sanitizeString(req.body?.categoryId, 60);
    const rawName = sanitizeString(req.body?.name, 110);
    const rawNameEn = sanitizeString(req.body?.nameEn, 110);
    const rawDescription = sanitizeString(req.body?.description, 400);
    const rawDescriptionEn = sanitizeString(req.body?.descriptionEn, 400);
    const price = Number(req.body?.price);
    const discountPercentRaw = Number(req.body?.discountPercent || 0);
    const discountPercent = Number.isFinite(discountPercentRaw)
      ? Math.min(95, Math.max(0, Math.round(discountPercentRaw)))
      : 0;
    const imageUrl = isSafeImageUrl(req.body?.imageUrl)
      ? normalizeOrPersistImageUrl(req.body.imageUrl).url
      : '';

    if (!restaurantId || !categoryId || !rawName || !Number.isFinite(price) || price <= 0 || price > 100000) {
      res.status(400).json({ error: 'يرجى التحقق من اسم الصنف والتصنيف والسعر الصحيح.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    const cat = db.categories.find((c) => c.id === categoryId && c.restaurantId === restaurantId);
    if (!rest || !cat || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'المطعم أو التصنيف غير صالح أو لا تملك صلاحية إدارة المنيو.' });
      return;
    }

    const access = getRestaurantAccessState(rest);
    if (access.isExpired) {
      res.status(402).json({
        error: 'انتهت الفترة التجريبية المجانية (7 أيام). اشترك الآن لإضافة الأصناف وتفعيل كامل المنيو.',
      });
      return;
    }

    const caps = getRestaurantPlanCapabilities(rest);
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === caps.effectiveTier) || SUBSCRIPTION_PLANS[0];
    const currentCount = db.menuItems.filter((i) => i.restaurantId === rest.id).length;
    if (caps.maxItems !== -1 && currentCount >= caps.maxItems) {
      const recommendedPlan: PlanId = access.isTrial
        ? 'starter'
        : caps.effectiveTier === 'starter'
        ? 'pro'
        : 'enterprise';
      res.status(403).json({
        error: access.isTrial
          ? `وصلت للحد الأقصى للأصناف (${caps.maxItems} صنفاً) في الخطة المجانية. اشترك في الباقة الأساسية (30 صنفاً) أو الباقة الاحترافية (75 صنفاً) أو باقة الأعمال لإضافة المزيد.`
          : `وصلت للحد الأقصى للأصناف (${caps.maxItems} صنفاً) في ${plan.nameAr}. قم بترقية الباقة لإضافة أصناف جديدة.`,
        upgradeRequired: true,
        recommendedPlan,
      });
      return;
    }
    if (!caps.canUseChefFeatured && Boolean(req.body?.featured)) {
      res.status(403).json({
        error: 'تمييز الأطباق بشارة «اختيار الشيف» متاح بدءاً من الباقة الاحترافية ($14.99). قم بالترقية لتفعيلها.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const caloriesRaw = req.body?.calories;
    const calories =
      caloriesRaw === null || caloriesRaw === '' || caloriesRaw === undefined
        ? null
        : Number.isFinite(Number(caloriesRaw)) && Number(caloriesRaw) >= 0 && Number(caloriesRaw) <= 20000
        ? Math.round(Number(caloriesRaw))
        : null;
    const rawCookingMethod = sanitizeString(req.body?.cookingMethod, 120);
    const rawCookingMethodEn = sanitizeString(req.body?.cookingMethodEn, 120);

    const [namePair, descPair, cookPair] = await Promise.all([
      resolveBilingualPair(rawName, rawNameEn),
      rawDescription || rawDescriptionEn
        ? resolveBilingualPair(rawDescription, rawDescriptionEn)
        : Promise.resolve({ ar: '', en: '' }),
      rawCookingMethod || rawCookingMethodEn
        ? resolveBilingualPair(rawCookingMethod, rawCookingMethodEn)
        : Promise.resolve({ ar: '', en: '' }),
    ]);

    const rawImageUrls: unknown[] = Array.isArray(req.body?.imageUrls) ? req.body.imageUrls : [];
    const sanitizedUrls = Array.from(
      new Set(
        rawImageUrls
          .filter((u): u is string => isSafeImageUrl(u) && String(u).trim().length > 0)
          .map((u) => normalizeOrPersistImageUrl(String(u).trim()).url)
          .filter(Boolean)
      )
    ).slice(0, 8);
    const primaryImage =
      sanitizedUrls[0] || imageUrl || '/src/assets/images/dish_wagyu_steak_1795615468930.jpg';
    const finalImageUrls = sanitizedUrls.length > 0 ? sanitizedUrls : [primaryImage];

    const rawItemDeptId = sanitizeString(req.body?.kitchenDepartmentId, 60);
    const itemKitchenDepartmentId =
      rawItemDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawItemDeptId)
        ? rawItemDeptId
        : undefined;

    const currentCatCount = db.menuItems.filter(
      (i) => i.restaurantId === rest.id && i.categoryId === cat.id
    ).length;
    const requestedSortRaw = Number(req.body?.sortOrder);
    const desiredPos =
      Number.isFinite(requestedSortRaw) && requestedSortRaw >= 1
        ? Math.min(currentCatCount + 1, Math.max(1, Math.round(requestedSortRaw)))
        : currentCatCount + 1;

    const discountedPrice = Number((price * (1 - discountPercent / 100)).toFixed(2));
    const item: MenuItem = {
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      categoryId: cat.id,
      kitchenDepartmentId: itemKitchenDepartmentId,
      name: namePair.ar || rawName,
      nameEn: namePair.en || rawNameEn || rawName,
      description: descPair.ar,
      ...(descPair.en ? { descriptionEn: descPair.en } : {}),
      price: Number(price.toFixed(2)),
      discountPercent,
      discountedPrice,
      imageUrl: primaryImage,
      imageUrls: finalImageUrls,
      available: req.body?.available !== false,
      featured: Boolean(req.body?.featured),
      spicy: Boolean(req.body?.spicy),
      vegetarian: Boolean(req.body?.vegetarian),
      isNew: Boolean(req.body?.isNew),
      calories,
      cookingMethod: cookPair.ar,
      ...(cookPair.en ? { cookingMethodEn: cookPair.en } : {}),
      sortOrder: currentCatCount + 1,
      posUpdatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const sortedCategoryItems = await mutateDb((draft) => {
      draft.menuItems.push(item);
      if (desiredPos <= currentCatCount) {
        return moveItemToPosition(draft, rest.id, cat.id, item.id, desiredPos);
      }
      return normalizeCategoryItemSortOrders(draft, rest.id, cat.id);
    });

    const latestItems = readDb().menuItems.filter((i) => i.restaurantId === rest.id);
    void dispatchPosWebhookForMenuSync(rest.id, latestItems).catch(() => undefined);

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    const savedItem = sortedCategoryItems.find((i) => i.id === item.id) || item;
    res.status(201).json({ item: savedItem, items: sortedCategoryItems });
  });

  app.post('/api/items/reorder', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const categoryId = sanitizeString(req.body?.categoryId, 60);
    const rawOrderedIds: unknown[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const orderedIds = rawOrderedIds
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());

    if (!restaurantId || !categoryId || orderedIds.length === 0) {
      res.status(400).json({ error: 'بيانات ترتيب الأصناف غير مكتملة.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    const cat = db.categories.find((c) => c.id === categoryId && c.restaurantId === restaurantId);
    if (!rest || !cat || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بترتيب أصناف هذا القسم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة التعديل.' });
      return;
    }

    const sortedItems = await mutateDb((draft) => {
      const catItems = normalizeCategoryItemSortOrders(draft, rest.id, cat.id);
      const rankMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => {
        if (!rankMap.has(id)) rankMap.set(id, idx);
      });
      const reordered = [...catItems].sort((a, b) => {
        const ra = rankMap.has(a.id) ? rankMap.get(a.id)! : 999999;
        const rb = rankMap.has(b.id) ? rankMap.get(b.id)! : 999999;
        if (ra !== rb) return ra - rb;
        return (a.sortOrder || 0) - (b.sortOrder || 0);
      });
      reordered.forEach((it, idx) => {
        it.sortOrder = idx + 1;
      });
      return reordered;
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ items: sortedItems });
  });

  app.patch('/api/items/:id', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.menuItems.find((i) => i.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الصنف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل هذا الصنف.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة الصلاحيات.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseChefFeatured && req.body?.featured === true) {
      res.status(403).json({
        error: 'تمييز الأطباق بشارة «اختيار الشيف» متاح بدءاً من الباقة الاحترافية ($14.99).',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const categoryId =
      req.body?.categoryId !== undefined ? sanitizeString(req.body.categoryId, 60) : existing.categoryId;
    const validCat = db.categories.find((c) => c.id === categoryId && c.restaurantId === rest.id);
    if (!validCat) {
      res.status(400).json({ error: 'التصنيف المحدد غير صالح.' });
      return;
    }

    const hasNameUpdate = req.body?.name !== undefined || req.body?.nameEn !== undefined;
    const rawName = req.body?.name !== undefined ? sanitizeString(req.body.name, 110) : existing.name;
    const rawNameEn = req.body?.nameEn !== undefined ? sanitizeString(req.body.nameEn, 110) : existing.nameEn;

    const hasDescUpdate =
      req.body?.description !== undefined || req.body?.descriptionEn !== undefined;
    const rawDescription =
      req.body?.description !== undefined ? sanitizeString(req.body.description, 400) : existing.description;
    const rawDescriptionEn =
      req.body?.descriptionEn !== undefined
        ? sanitizeString(req.body.descriptionEn, 400)
        : existing.descriptionEn || '';

    const hasCookUpdate =
      req.body?.cookingMethod !== undefined || req.body?.cookingMethodEn !== undefined;
    const rawCook =
      req.body?.cookingMethod !== undefined
        ? sanitizeString(req.body.cookingMethod, 120)
        : existing.cookingMethod || '';
    const rawCookEn =
      req.body?.cookingMethodEn !== undefined
        ? sanitizeString(req.body.cookingMethodEn, 120)
        : existing.cookingMethodEn || '';

    const price = req.body?.price !== undefined ? Number(req.body.price) : existing.price;
    const discountPercentRaw =
      req.body?.discountPercent !== undefined ? Number(req.body.discountPercent) : existing.discountPercent;
    const discountPercent = Number.isFinite(discountPercentRaw)
      ? Math.min(95, Math.max(0, Math.round(discountPercentRaw)))
      : existing.discountPercent;

    if (!rawName || !Number.isFinite(price) || price <= 0 || price > 100000) {
      res.status(400).json({ error: 'يرجى التحقق من اسم الصنف والسعر.' });
      return;
    }

    const [namePair, descPair, cookPair] = await Promise.all([
      hasNameUpdate
        ? resolveBilingualPair(rawName, rawNameEn)
        : Promise.resolve({ ar: existing.name, en: existing.nameEn }),
      hasDescUpdate
        ? rawDescription || rawDescriptionEn
          ? resolveBilingualPair(rawDescription, rawDescriptionEn)
          : Promise.resolve({ ar: '', en: '' })
        : Promise.resolve({ ar: existing.description, en: existing.descriptionEn || '' }),
      hasCookUpdate
        ? rawCook || rawCookEn
          ? resolveBilingualPair(rawCook, rawCookEn)
          : Promise.resolve({ ar: '', en: '' })
        : Promise.resolve({ ar: existing.cookingMethod || '', en: existing.cookingMethodEn || '' }),
    ]);

    const imageUrl =
      req.body?.imageUrl !== undefined && isSafeImageUrl(req.body.imageUrl)
        ? normalizeOrPersistImageUrl(req.body.imageUrl).url
        : existing.imageUrl;

    const hasImageUrlsPayload = Array.isArray(req.body?.imageUrls);
    const parsedImageUrls = hasImageUrlsPayload
      ? Array.from(
          new Set(
            (req.body.imageUrls as unknown[])
              .filter((u): u is string => isSafeImageUrl(u) && String(u).trim().length > 0)
              .map((u) => normalizeOrPersistImageUrl(String(u).trim()).url)
              .filter(Boolean)
          )
        ).slice(0, 8)
      : null;

    const discountedPrice = Number((price * (1 - discountPercent / 100)).toFixed(2));
    const hasSortOrderField = req.body?.sortOrder !== undefined;
    const nextSortOrderNum = hasSortOrderField ? Number(req.body?.sortOrder) : NaN;
    const prevCategoryId = existing.categoryId;

    const updated = await mutateDb((draft) => {
      const target = draft.menuItems.find((i) => i.id === id)!;
      const movedCategory = prevCategoryId !== categoryId;
      target.categoryId = categoryId;
      if (movedCategory && !hasSortOrderField) {
        target.sortOrder =
          draft.menuItems.filter((i) => i.restaurantId === rest.id && i.categoryId === categoryId).length + 1;
      }
      target.name = namePair.ar || rawName;
      target.nameEn = namePair.en || rawNameEn || rawName;
      target.description = descPair.ar;
      target.descriptionEn = descPair.en || undefined;
      target.price = Number(price.toFixed(2));
      target.discountPercent = discountPercent;
      target.discountedPrice = discountedPrice;
      if (parsedImageUrls && parsedImageUrls.length > 0) {
        target.imageUrls = parsedImageUrls;
        target.imageUrl = parsedImageUrls[0];
      } else {
        target.imageUrl = imageUrl || target.imageUrl;
        if (!Array.isArray(target.imageUrls) || target.imageUrls.length === 0) {
          target.imageUrls = [target.imageUrl];
        } else {
          target.imageUrls = [target.imageUrl, ...target.imageUrls.slice(1).filter((u) => u !== target.imageUrl)];
        }
      }
      if (typeof req.body?.available === 'boolean') target.available = req.body.available;
      if (typeof req.body?.featured === 'boolean') target.featured = req.body.featured;
      if (typeof req.body?.spicy === 'boolean') target.spicy = req.body.spicy;
      if (typeof req.body?.vegetarian === 'boolean') target.vegetarian = req.body.vegetarian;
      if (typeof req.body?.isNew === 'boolean') target.isNew = req.body.isNew;
      if (req.body?.calories !== undefined) {
        const cRaw = req.body.calories;
        target.calories =
          cRaw === null || cRaw === ''
            ? null
            : Number.isFinite(Number(cRaw)) && Number(cRaw) >= 0 && Number(cRaw) <= 20000
            ? Math.round(Number(cRaw))
            : target.calories ?? null;
      }
      if (hasCookUpdate) {
        target.cookingMethod = cookPair.ar;
        target.cookingMethodEn = cookPair.en || undefined;
      }
      if (req.body?.kitchenDepartmentId !== undefined) {
        const rawDeptId = sanitizeString(req.body.kitchenDepartmentId, 60);
        target.kitchenDepartmentId =
          rawDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawDeptId)
            ? rawDeptId
            : undefined;
      }
      target.posUpdatedAt = new Date().toISOString();

      if (movedCategory) {
        normalizeCategoryItemSortOrders(draft, rest.id, prevCategoryId);
      }
      if (hasSortOrderField && Number.isFinite(nextSortOrderNum) && nextSortOrderNum >= 1) {
        moveItemToPosition(draft, rest.id, categoryId, id, nextSortOrderNum);
      } else {
        normalizeCategoryItemSortOrders(draft, rest.id, categoryId);
      }
      return draft.menuItems.find((i) => i.id === id) || target;
    });

    const latestItems = readDb().menuItems.filter((i) => i.restaurantId === rest.id);
    void dispatchPosWebhookForMenuSync(rest.id, latestItems).catch(() => undefined);

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ item: updated });
  });

  app.delete('/api/items/:id', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.menuItems.find((i) => i.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الصنف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageMenu')) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا الصنف.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستعادة الصلاحيات.' });
      return;
    }

    await mutateDb((draft) => {
      draft.menuItems = draft.menuItems.filter((i) => i.id !== id);
      normalizeCategoryItemSortOrders(draft, rest.id, existing.categoryId);
    });

    await awaitCloudSyncBounded(
      rest.ownerId,
      4500,
      rest.ownerId === req.auth!.sub ? fbSess?.firebaseUid : undefined,
      rest.ownerId === req.auth!.sub ? fbSess?.idToken : undefined
    );
    res.json({ deleted: true });
  });

  const clampFloorCoord = (value: unknown, fallback: number): number => {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.round(Math.max(8, Math.min(92, n)) * 10) / 10;
  };

  const normalizeTableShape = (value: unknown): TableShape =>
    value === 'circle' ? 'circle' : 'rectangle';

  const getRecommendedUpgradeForTableLimit = (
    rest: Restaurant
  ): { planId: PlanId; ar: string; en: string; currentAr: string; currentEn: string } => {
    const access = getRestaurantAccessState(rest);
    if (access.isTrial) {
      return {
        planId: 'starter',
        currentAr: 'الفترة التجريبية المجانية (7 أيام)',
        currentEn: 'Free 7-Day Trial',
        ar: 'قم بالترقية إلى الباقة الأساسية (5 طاولات) أو الاحترافية (7 طاولات) أو باقة الأعمال (طاولات غير محدودة).',
        en: 'Upgrade to Starter (5 tables), Pro (7 tables), or Enterprise (unlimited tables).',
      };
    }
    if (rest.planId === 'starter') {
      return {
        planId: 'pro',
        currentAr: 'الباقة الأساسية',
        currentEn: 'Starter Plan',
        ar: 'قم بالترقية إلى الباقة الاحترافية (7 طاولات) أو باقة الأعمال (طاولات غير محدودة).',
        en: 'Upgrade to Pro (7 tables) or Enterprise (unlimited tables).',
      };
    }
    return {
      planId: 'enterprise',
      currentAr: 'الباقة الاحترافية',
      currentEn: 'Pro Plan',
      ar: 'قم بالترقية إلى باقة الأعمال للحصول على عدد طاولات غير محدود.',
      en: 'Upgrade to Enterprise for unlimited tables.',
    };
  };

  // Tables Management (Owner & Active Supervisors)
  app.post('/api/tables', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const tableNumber = sanitizeString(req.body?.tableNumber, 24);
    const chairs = Math.floor(Number(req.body?.chairs));
    const tableType = isValidTableType(req.body?.tableType) ? req.body.tableType : 'indoor';
    const shape: TableShape = normalizeTableShape(req.body?.shape);
    const notes = sanitizeString(req.body?.notes, 120);
    const rawImg = isSafeImageUrl(req.body?.imageUrl)
      ? normalizeOrPersistImageUrl(req.body.imageUrl).url
      : '';

    if (!restaurantId || !tableNumber || !Number.isFinite(chairs) || chairs < 1 || chairs > 30) {
      res.status(400).json({ error: 'يرجى إدخال رقم الطاولة وعدد الكراسي (1 إلى 30).' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageTables')) {
      res.status(403).json({ error: 'غير مصرح لك بإضافة طاولات لهذا المطعم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لإدارة الطاولات.' });
      return;
    }
    const caps = getRestaurantPlanCapabilities(rest);
    if (!caps.canUseTablesAndReservations) {
      res.status(403).json({
        error: 'ميزة إدارة الطاولات غير متاحة في الحساب المنتهي. يرجى تجديد الاشتراك.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }
    const existingTables = db.tables.filter((t) => t.restaurantId === rest.id);
    if (caps.maxTables !== -1 && existingTables.length >= caps.maxTables) {
      const rec = getRecommendedUpgradeForTableLimit(rest);
      res.status(403).json({
        error: `وصلت للحد الأقصى للطاولات (${caps.maxTables} طاولات) في باقتك الحالية (${rec.currentAr}). ${rec.ar}`,
        upgradeRequired: true,
        recommendedPlan: rec.planId,
      });
      return;
    }

    const idx = existingTables.length;
    const defaultPosX = 18 + (idx % 4) * 21;
    const defaultPosY = 24 + (Math.floor(idx / 4) % 3) * 26;
    const posX = req.body?.posX !== undefined ? clampFloorCoord(req.body.posX, defaultPosX) : defaultPosX;
    const posY = req.body?.posY !== undefined ? clampFloorCoord(req.body.posY, defaultPosY) : defaultPosY;

    const table: RestaurantTable = {
      id: `tbl_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      tableNumber,
      chairs,
      tableType,
      shape,
      posX,
      posY,
      status: 'available',
      manualOccupied: false,
      occupiedAt: null,
      currentOrderIds: [],
      notes,
      imageUrl: rawImg || getDefaultTableImage(tableType),
      createdAt: new Date().toISOString(),
    };

    await mutateDb((draft) => {
      draft.tables.push(table);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ table });
  });

  // Batch save floor plan layout positions for a restaurant
  app.patch('/api/tables/layout', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const positionsRaw = Array.isArray(req.body?.positions) ? req.body.positions : [];
    if (!restaurantId || positionsRaw.length === 0) {
      res.status(400).json({ error: 'بيانات تخطيط الصالة غير صالحة.' });
      return;
    }
    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageTables')) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل مخطط طاولات هذا المطعم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لإدارة الطاولات.' });
      return;
    }

    const posMap = new Map<string, { posX: number; posY: number; shape?: TableShape }>();
    for (const entry of positionsRaw) {
      const id = sanitizeString(entry?.id, 60);
      if (!id) continue;
      const shape =
        entry?.shape === 'circle' || entry?.shape === 'rectangle'
          ? (entry.shape as TableShape)
          : undefined;
      posMap.set(id, {
        posX: clampFloorCoord(entry?.posX, 50),
        posY: clampFloorCoord(entry?.posY, 50),
        shape,
      });
    }

    const updatedTables = await mutateDb((draft) => {
      const changed: RestaurantTable[] = [];
      for (const tbl of draft.tables) {
        if (tbl.restaurantId !== rest.id) continue;
        const p = posMap.get(tbl.id);
        if (!p) continue;
        tbl.posX = p.posX;
        tbl.posY = p.posY;
        if (p.shape) tbl.shape = p.shape;
        changed.push(tbl);
      }
      return changed;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ tables: updatedTables });
  });

  app.patch('/api/tables/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.tables.find((t) => t.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الطاولة غير موجودة.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageTables')) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل هذه الطاولة.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لإدارة الطاولات.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseTablesAndReservations) {
      res.status(403).json({
        error: 'ميزة إدارة الطاولات غير متاحة في الحساب المنتهي. يرجى تجديد الاشتراك.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const statusRaw = req.body?.status;
    const validStatus: TableStatus | undefined =
      statusRaw === 'available' || statusRaw === 'reserved' || statusRaw === 'occupied'
        ? statusRaw
        : undefined;

    const updated = await mutateDb((draft) => {
      const target = draft.tables.find((t) => t.id === id)!;
      if (req.body?.tableNumber !== undefined) {
        const num = sanitizeString(req.body.tableNumber, 24);
        if (num) target.tableNumber = num;
      }
      if (req.body?.chairs !== undefined) {
        const c = Math.floor(Number(req.body.chairs));
        if (Number.isFinite(c) && c >= 1 && c <= 30) target.chairs = c;
      }
      if (isValidTableType(req.body?.tableType)) {
        target.tableType = req.body.tableType;
      }
      if (req.body?.shape === 'circle' || req.body?.shape === 'rectangle') {
        target.shape = req.body.shape;
      }
      if (req.body?.posX !== undefined) {
        target.posX = clampFloorCoord(req.body.posX, target.posX ?? 50);
      }
      if (req.body?.posY !== undefined) {
        target.posY = clampFloorCoord(req.body.posY, target.posY ?? 50);
      }
      if (validStatus) {
        target.status = validStatus;
        if (validStatus === 'occupied') {
          if (!target.occupiedAt) target.occupiedAt = new Date().toISOString();
          if (req.body?.manualOccupied !== undefined) {
            target.manualOccupied = Boolean(req.body.manualOccupied);
          } else {
            target.manualOccupied = true;
          }
        } else if (validStatus === 'available') {
          target.manualOccupied = false;
          target.occupiedAt = null;
          if (req.body?.currentOrderIds === undefined) {
            target.currentOrderIds = [];
          }
        }
      }
      if (req.body?.manualOccupied !== undefined && !validStatus) {
        target.manualOccupied = Boolean(req.body.manualOccupied);
      }
      if (req.body?.occupiedAt !== undefined) {
        if (req.body.occupiedAt === null || req.body.occupiedAt === '') {
          target.occupiedAt = null;
        } else if (typeof req.body.occupiedAt === 'string') {
          target.occupiedAt = sanitizeString(req.body.occupiedAt, 40);
        }
      }
      if (Array.isArray(req.body?.currentOrderIds)) {
        const allowedOrderIds = new Set(
          draft.orders.filter((o) => o.restaurantId === rest.id).map((o) => o.id)
        );
        target.currentOrderIds = req.body.currentOrderIds
          .map((oid: unknown) => sanitizeString(oid, 60))
          .filter((oid: string) => oid && allowedOrderIds.has(oid));
      }
      if (req.body?.notes !== undefined) target.notes = sanitizeString(req.body.notes, 120);
      if (req.body?.imageUrl !== undefined && isSafeImageUrl(req.body.imageUrl)) {
        const cleanUrl = normalizeOrPersistImageUrl(req.body.imageUrl).url;
        target.imageUrl = cleanUrl || getDefaultTableImage(target.tableType);
      }
      return target;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ table: updated });
  });

  app.delete('/api/tables/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.tables.find((t) => t.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الطاولة غير موجودة.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذه الطاولة.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لإدارة الطاولات.' });
      return;
    }

    await mutateDb((draft) => {
      draft.tables = draft.tables.filter((t) => t.id !== id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ deleted: true });
  });

  // Early manual release of a reserved/occupied table (also closes active reservation)
  app.post('/api/tables/:id/release', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.tables.find((t) => t.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الطاولة غير موجودة.' });
      return;
    }
    const rest = db.restaurants.find(
      (r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بإدارة هذه الطاولة.' });
      return;
    }

    const updatedTable = await mutateDb((draft) => {
      const tbl = draft.tables.find((t) => t.id === id)!;
      tbl.status = 'available';
      tbl.manualOccupied = false;
      tbl.occupiedAt = null;
      tbl.currentOrderIds = [];
      const nowIso = new Date().toISOString();
      const nowTime = `${String(new Date().getHours()).padStart(2, '0')}:${String(
        new Date().getMinutes()
      ).padStart(2, '0')}`;
      for (const rsv of draft.reservations) {
        if (
          rsv.tableId === id &&
          (rsv.status === 'pending' || rsv.status === 'confirmed')
        ) {
          rsv.endsAt = nowIso;
          rsv.endTime = nowTime;
          if (rsv.status === 'pending') {
            rsv.status = 'confirmed';
          }
        }
      }
      return tbl;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ table: updatedTable, released: true });
  });

  // Raw TCP LAN Port 9100 printer test (works on local/LAN host deployments)
  app.post('/api/printers/tcp-test', requireAuth, async (req: AuthedRequest, res) => {
    const reqRestId = sanitizeString(req.body?.restaurantId, 60);
    const dbCheck = readDb();
    const canPrintAny = reqRestId
      ? (() => {
          const r = dbCheck.restaurants.find(
            (x) => x.id === reqRestId && canManageRestaurant(dbCheck, x, req.auth!.sub)
          );
          return Boolean(r && getRestaurantPlanCapabilities(r).canUseThermalPrinter);
        })()
      : dbCheck.restaurants.some(
          (x) =>
            canManageRestaurant(dbCheck, x, req.auth!.sub) &&
            getRestaurantPlanCapabilities(x).canUseThermalPrinter
        );
    if (!canPrintAny) {
      res.status(403).json({
        error: 'تسجيل وفحص الطابعات متاح عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const ip = sanitizeString(req.body?.ipAddress, 64);
    const rawPort = Number(req.body?.port);
    const port = Number.isFinite(rawPort) && rawPort >= 1 && rawPort <= 65535 ? Math.round(rawPort) : 9100;

    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && !/^[a-zA-Z0-9.-]+$/.test(ip)) {
      res.status(400).json({ error: 'عنوان IP للطابعة غير صالح.' });
      return;
    }

    const result = await new Promise<{ ok: boolean; latencyMs: number; reason?: string; error?: string }>((resolve) => {
      const started = Date.now();
      const socket = new net.Socket();
      let settled = false;
      const done = (ok: boolean, reason?: string, error?: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ ok, latencyMs: Date.now() - started, reason, error });
      };
      socket.setTimeout(2200);
      socket.connect(port, ip, () => done(true));
      socket.on('timeout', () => done(false, 'Timeout', 'انتهت مهلة الاتصال بمنفذ الطابعة.'));
      socket.on('error', (err) => {
        const msg = err.message || 'تعذر الوصول إلى الطابعة على الشبكة.';
        const reason = /ECONNREFUSED/i.test(msg)
          ? 'Connection Refused'
          : /ETIMEDOUT|timeout/i.test(msg)
          ? 'Timeout'
          : 'Unreachable';
        done(false, reason, msg);
      });
    });

    if (!result.ok) {
      res.status(502).json({
        ok: false,
        reason: result.reason || 'Timeout',
        error: `تعذر الوصول مباشرة إلى ${ip}:${port} (${result.reason || 'Timeout'}). استخدم أداة الربط المحلية (Print Bridge) على جهاز الكاشير للطباعة داخل شبكتك.`,
        details: result.error,
      });
      return;
    }
    res.json({ ok: true, ip, port, latencyMs: result.latencyMs });
  });

  // Raw ESC/POS socket print from backend when backend runs inside the restaurant LAN
  app.post('/api/printers/tcp-print', requireAuth, async (req: AuthedRequest, res) => {
    const reqRestId = sanitizeString(req.body?.restaurantId, 60);
    const dbCheck = readDb();
    const canPrintAny = reqRestId
      ? (() => {
          const r = dbCheck.restaurants.find(
            (x) => x.id === reqRestId && hasRestaurantPermission(dbCheck, x, req.auth!.sub, 'managePrinters')
          );
          return Boolean(r && getRestaurantPlanCapabilities(r).canUseThermalPrinter);
        })()
      : dbCheck.restaurants.some(
          (x) =>
            hasRestaurantPermission(dbCheck, x, req.auth!.sub, 'managePrinters') &&
            getRestaurantPlanCapabilities(x).canUseThermalPrinter
        );
    if (!canPrintAny) {
      res.status(403).json({
        error: 'الطباعة الحرارية متاحة عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const ip = sanitizeString(req.body?.ipAddress, 64);
    const rawPort = Number(req.body?.port);
    const port = Number.isFinite(rawPort) && rawPort >= 1 && rawPort <= 65535 ? Math.round(rawPort) : 9100;
    const base64 = typeof req.body?.escposBase64 === 'string' ? req.body.escposBase64 : '';

    if (!ip || !base64) {
      res.status(400).json({ error: 'بيانات الطابعة أو الفاتورة غير مكتملة.' });
      return;
    }
    const payload = Buffer.from(base64, 'base64');
    if (payload.length === 0 || payload.length > 512 * 1024) {
      res.status(400).json({ error: 'حجم بيانات الطباعة غير صالح.' });
      return;
    }

    const sent = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean, error?: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ ok, error });
      };
      socket.setTimeout(3500);
      socket.connect(port, ip, () => {
        socket.write(payload, () => {
          socket.end();
          finish(true);
        });
      });
      socket.on('timeout', () => finish(false, 'Timeout connecting to printer'));
      socket.on('error', (err) => finish(false, err.message));
    });

    if (!sent.ok) {
      res.status(502).json({
        ok: false,
        error: 'تعذر الإرسال المباشر عبر TCP؛ تأكد من تشغيل أداة الربط المحلية (Print Bridge) على نفس الشبكة.',
        details: sent.error,
      });
      return;
    }
    res.json({ ok: true, bytesSent: payload.length });
  });

  // Generate or rotate Cloud Print Bridge Pairing Token for restaurant
  app.post('/api/printers/pairing-token', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const forceNew = Boolean(req.body?.rotate);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && hasRestaurantPermission(db, r, req.auth!.sub, 'managePrinters')
    );
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بإدارة طابعات هذا المطعم.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseThermalPrinter) {
      res.status(403).json({
        error: 'توليد رمز ربط الطابعة متاح عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    if (rest.printerPairingToken && !forceNew) {
      res.json({ pairingToken: rest.printerPairingToken });
      return;
    }

    const tokenCode = `MP-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    await mutateDb((draft) => {
      const target = draft.restaurants.find((r) => r.id === rest.id);
      if (target) {
        target.printerPairingToken = tokenCode;
      }
    });
    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ pairingToken: tokenCode });
  });

  // Enqueue a receipt job for connected Windows/Mac/Linux or Android Print Bridge
  app.post('/api/printers/queue', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const printerId = sanitizeString(req.body?.printerId, 60) || 'prt_primary';
    const orderNumber = sanitizeString(req.body?.orderNumber, 32) || 'TEST-001';
    const orderId = sanitizeString(req.body?.orderId, 60) || `test_${Date.now()}`;
    const ipAddress = sanitizeString(req.body?.ipAddress, 64) || undefined;
    const rawPort = Number(req.body?.port);
    const port = Number.isFinite(rawPort) && rawPort >= 1 && rawPort <= 65535 ? Math.round(rawPort) : 9100;
    const paperWidth = req.body?.paperWidth === '58mm' ? '58mm' : '80mm';
    const copies = Math.max(1, Math.min(5, Number(req.body?.copies) || 1));
    const escposBase64 = typeof req.body?.escposBase64 === 'string' ? req.body.escposBase64 : '';
    const receiptText = sanitizeString(req.body?.receiptText, 8000) || `Order #${orderNumber}`;
    const printerName = sanitizeString(req.body?.printerName, 80) || 'POS Printer';

    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && hasRestaurantPermission(db, r, req.auth!.sub, 'managePrinters')
    );
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بإرسال فواتير الطباعة لهذا المطعم.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseThermalPrinter) {
      res.status(403).json({
        error: 'إرسال الفواتير للطابعة متاح عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const departmentId = sanitizeString(req.body?.departmentId, 60) || undefined;
    const departmentName = sanitizeString(req.body?.departmentName, 80) || undefined;
    const ticketMode = req.body?.ticketMode === 'kitchen' ? 'kitchen' : req.body?.ticketMode === 'customer' ? 'customer' : undefined;
    const isCashier = Boolean(req.body?.isCashier);
    const escposIsRaster = Boolean(req.body?.escposIsRaster);
    const rawDeptItems = Array.isArray(req.body?.departmentItems)
      ? (req.body.departmentItems as OrderItemSnapshot[]).slice(0, 120)
      : undefined;
    const rawOrderMeta =
      req.body?.orderMeta && typeof req.body.orderMeta === 'object'
        ? (req.body.orderMeta as CloudPrintJob['orderMeta'])
        : undefined;
    const idempotencyKey = sanitizeString(req.body?.idempotencyKey, 120) || undefined;
    const allowDuplicate = Boolean(req.body?.allowDuplicate);

    if (idempotencyKey && !allowDuplicate) {
      const existing = (db.printJobs || []).find(
        (j) => j.restaurantId === rest.id && j.idempotencyKey === idempotencyKey
      );
      if (existing) {
        res.status(200).json({ job: existing, deduplicated: true });
        return;
      }
    }

    const job: CloudPrintJob = {
      id: `job_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: rest.id,
      printerId,
      printerName,
      departmentId,
      departmentName,
      ticketMode,
      isCashier,
      escposIsRaster,
      ipAddress,
      port,
      paperWidth,
      copies,
      orderId,
      orderNumber,
      receiptText,
      escposBase64:
        escposBase64 || Buffer.from(`\x1b@\n${receiptText}\n\n\n\x1d\x56\x42\x00`, 'utf8').toString('base64'),
      departmentItems: rawDeptItems,
      orderMeta: rawOrderMeta,
      status: 'queued',
      idempotencyKey: allowDuplicate ? undefined : idempotencyKey,
      isReprint: allowDuplicate ? true : undefined,
      target: ipAddress ? `${ipAddress}:${port}` : printerName,
      attempts: 0,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((draft) => {
      if (!Array.isArray(draft.printJobs)) draft.printJobs = [];
      if (idempotencyKey && !allowDuplicate) {
        const dup = draft.printJobs.find(
          (j) => j.restaurantId === rest.id && j.idempotencyKey === idempotencyKey
        );
        if (dup) return;
      }
      draft.printJobs.push(job);
      if (draft.printJobs.length > 300) {
        draft.printJobs = draft.printJobs.slice(-300);
      }
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ job });
  });

  // Enqueue department-routed print jobs (Print All, Specific Kitchen Department, or Reprint)
  app.post('/api/orders/:id/print-departments', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const modeRaw = sanitizeString(req.body?.mode, 24);
    const mode: 'all' | 'cashier' | 'kitchen_only' | 'department' | 'reprint' =
      modeRaw === 'department' ||
      modeRaw === 'reprint' ||
      modeRaw === 'cashier' ||
      modeRaw === 'kitchen_only'
        ? modeRaw
        : 'all';
    const departmentId = sanitizeString(req.body?.departmentId, 60) || undefined;
    const lang: 'ar' | 'en' = req.body?.lang === 'en' ? 'en' : 'ar';

    const db = readDb();
    const order = db.orders.find((o) => o.id === id);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const rest = db.restaurants.find(
      (r) => r.id === order.restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (
      !rest ||
      (!hasRestaurantPermission(db, rest, req.auth!.sub, 'managePrinters') &&
        !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageOrders'))
    ) {
      res.status(403).json({ error: 'غير مصرح لك بطباعة طلبات هذا المطعم.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseThermalPrinter) {
      res.status(403).json({
        error: 'طباعة أقسام المطبخ متاحة عند الاشتراك في أي باقة ($9.99 أو $14.99 أو $19.99).',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const enabledDepts = (rest.kitchenDepartments || []).filter((d) => d.enabled !== false);
    if (enabledDepts.length === 0) {
      res.status(400).json({
        error: 'لم يتم تعريف أي قسم مطبخ وطابعته بعد. أضف الأقسام من الإعدادات ← الطابعات.',
      });
      return;
    }
    if (
      mode === 'department' &&
      departmentId !== UNASSIGNED_DEPT_ID &&
      (!departmentId || !enabledDepts.some((d) => d.id === departmentId))
    ) {
      res.status(400).json({ error: 'قسم المطبخ المحدد غير موجود أو معطّل.' });
      return;
    }

    const jobs = await mutateDb((draft) =>
      queueKitchenDepartmentPrintJobs(draft, rest, order, {
        mode,
        departmentId,
        lang,
      })
    );

    if (jobs.length === 0) {
      res.json({
        ok: true,
        queuedCount: 0,
        jobs: [],
        message:
          lang === 'en'
            ? 'No items in this order matched the selected kitchen department(s).'
            : 'لا توجد أصناف مطابقة للقسم المحدد ضمن هذا الطلب.',
      });
      return;
    }

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ ok: true, queuedCount: jobs.length, jobs });
  });

  // Cloud Print Bridge Polling Endpoint (used by Windows .bat, Mac/Linux .sh, & Android QR Station)
  app.get('/api/printers/bridge/poll', (req, res) => {
    const token = sanitizeString(req.query?.token, 120);
    if (!token) {
      res.status(401).json({ error: 'رمز الربط مطلوب.' });
      return;
    }
    const db = readDb();
    const rest = db.restaurants.find((r) => r.printerPairingToken === token);
    if (!rest) {
      res.status(404).json({ error: 'رمز الربط غير صالح أو تم استبداله.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseThermalPrinter) {
      res.status(403).json({
        error: 'خدمة طباعة الكاشير متاحة عند الاشتراك في أي باقة مدفوعة.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }
    const pendingJobs = (db.printJobs || []).filter(
      (j) =>
        j.restaurantId === rest.id &&
        (j.status === 'pending' || j.status === 'queued')
    );
    const recentJobs = (db.printJobs || [])
      .filter((j) => j.restaurantId === rest.id)
      .slice(-30)
      .reverse();

    if (pendingJobs.length > 0) {
      const nowIso = new Date().toISOString();
      const pendingIds = new Set(pendingJobs.map((j) => j.id));
      void mutateDb((draft) => {
        for (const pj of draft.printJobs || []) {
          if (pj.restaurantId === rest.id && pendingIds.has(pj.id)) {
            pj.status = 'sent';
            pj.sentAt = nowIso;
            pj.attempts = (pj.attempts || 0) + 1;
          }
        }
      });
    }

    res.json({
      restaurant: {
        id: rest.id,
        name: rest.name,
        nameEn: rest.nameEn,
        currency: rest.currency,
      },
      printers: rest.printers || (rest.printerConfig ? [rest.printerConfig] : []),
      kitchenDepartments: rest.kitchenDepartments || [],
      jobs: pendingJobs,
      recentJobs,
      serverTime: new Date().toISOString(),
    });
  });

  // Tenant-isolated print job history endpoint for Dashboard Logs
  app.get('/api/printers/jobs', requireAuth, (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.query?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بعرض سجل طباعة هذا المطعم.' });
      return;
    }
    const jobs = (db.printJobs || [])
      .filter((j) => j.restaurantId === rest.id)
      .slice(-40)
      .reverse();
    res.json({ jobs });
  });

  // Reprint a specific department print job (tenant-isolated)
  app.post('/api/printers/jobs/:jobId/reprint', requireAuth, async (req: AuthedRequest, res) => {
    const jobId = sanitizeString(req.params.jobId, 80);
    const db = readDb();
    const existing = (db.printJobs || []).find((j) => j.id === jobId);
    if (!existing) {
      res.status(404).json({ error: 'مهمة الطباعة غير موجودة.' });
      return;
    }
    const rest = db.restaurants.find(
      (r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageOrders')) {
      res.status(403).json({ error: 'غير مصرح لك بإعادة طباعة هذه المهمة.' });
      return;
    }
    const cloned: CloudPrintJob = {
      ...existing,
      id: `job_${crypto.randomUUID().slice(0, 10)}`,
      status: 'queued',
      idempotencyKey: undefined,
      isReprint: true,
      errorReason: undefined,
      sentAt: undefined,
      printedAt: undefined,
      failedAt: undefined,
      attempts: 0,
      target: existing.ipAddress
        ? `${existing.ipAddress}:${existing.port || 9100}`
        : existing.printerName || existing.departmentName || 'Printer',
      createdAt: new Date().toISOString(),
    };
    await mutateDb((draft) => {
      if (!Array.isArray(draft.printJobs)) draft.printJobs = [];
      draft.printJobs.push(cloned);
      if (draft.printJobs.length > 300) {
        draft.printJobs = draft.printJobs.slice(-300);
      }
    });
    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ ok: true, job: cloned });
  });

  // Acknowledge Cloud Print Job Status (sent / printed / failed + errorReason)
  app.post('/api/printers/bridge/ack', async (req, res) => {
    const token = sanitizeString(req.body?.token, 120);
    const jobId = sanitizeString(req.body?.jobId, 80);
    const rawStatus = sanitizeString(req.body?.status, 16);
    const ackStatus: 'sent' | 'printed' | 'failed' =
      rawStatus === 'failed' || rawStatus === 'sent' ? rawStatus : 'printed';
    const errorReason = sanitizeString(req.body?.errorReason, 320) || undefined;
    const targetStr = sanitizeString(req.body?.target, 120) || undefined;
    if (!token || !jobId) {
      res.status(400).json({ error: 'رمز الربط ومعرف المهمة مطلوبان.' });
      return;
    }
    const db = readDb();
    const rest = db.restaurants.find((r) => r.printerPairingToken === token);
    if (!rest) {
      res.status(404).json({ error: 'رمز الربط غير صالح.' });
      return;
    }
    if (!getRestaurantPlanCapabilities(rest).canUseThermalPrinter) {
      res.status(403).json({
        error: 'خدمة طباعة الكاشير متوقفة حالياً — يتطلب تفعيل أو تجديد الاشتراك.',
        upgradeRequired: true,
        recommendedPlan: 'starter',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    await mutateDb((draft) => {
      const target = (draft.printJobs || []).find(
        (j) => j.id === jobId && j.restaurantId === rest.id
      );
      if (target) {
        target.status = ackStatus;
        if (targetStr) target.target = targetStr;
        if (ackStatus === 'printed') {
          target.printedAt = nowIso;
          target.errorReason = undefined;
        } else if (ackStatus === 'failed') {
          target.failedAt = nowIso;
          target.errorReason = errorReason || 'Print failed';
        } else if (ackStatus === 'sent') {
          target.sentAt = nowIso;
        }
      }
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ ok: true, jobId, status: ackStatus });
  });

  // Orders Status & Delivery Tracking Update (Owner / Supervisor — cancellation requires platform cancellationCode)
  app.patch('/api/orders/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const statusRaw = req.body?.status;
    const validStatus: OrderStatus | null =
      statusRaw === 'pending' ||
      statusRaw === 'accepted' ||
      statusRaw === 'new' ||
      statusRaw === 'preparing' ||
      statusRaw === 'ready' ||
      statusRaw === 'out_for_delivery' ||
      statusRaw === 'completed' ||
      statusRaw === 'cancelled'
        ? statusRaw
        : null;
    if (!validStatus && req.body?.driverName === undefined && req.body?.driverPhone === undefined && req.body?.estimatedMinutes === undefined) {
      res.status(400).json({ error: 'حالة الطلب غير صالحة.' });
      return;
    }

    const db = readDb();
    const existing = db.orders.find((o) => o.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageOrders')) {
      res.status(403).json({ error: 'غير مصرح لك بتحديث هذا الطلب.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لاستئناف إدارة الطلبات.' });
      return;
    }
    if (existing.status === 'cancelled') {
      res.status(400).json({
        error: 'هذا الطلب ملغى نهائياً ولا يمكن تعديله أو تحويله إلى مكتمل أو أي حالة أخرى.',
        orderLockedCancelled: true,
      });
      return;
    }
    if (existing.status === 'completed') {
      res.status(400).json({
        error: 'هذا الطلب مكتمل نهائياً ولا يمكن تغيير حالته أو إلغاؤه.',
        orderLockedCompleted: true,
      });
      return;
    }

    let resolvedCancelledByName: string | undefined;
    let resolvedCancelledByRole: 'owner' | 'supervisor' | undefined;

    if (validStatus === 'cancelled') {
      if (!hasRestaurantPermission(db, rest, req.auth!.sub, 'cancelOrders')) {
        res.status(403).json({ error: 'لا تملك صلاحية إلغاء الطلبات.' });
        return;
      }
      const providedCode = sanitizeString(req.body?.cancellationCode, 32);
      const expectedCode = (
        rest.orderCancellationCode ||
        db.platformSettings.orderCancellationCode ||
        '0000'
      ).trim();
      if (!providedCode || providedCode !== expectedCode) {
        res.status(403).json({
          error: 'كود إلغاء الطلب غير صحيح أو مفقود. يرجى إدخال كود الإلغاء المعتمد.',
          invalidCancellationCode: true,
        });
        return;
      }

      const rawAuthorizer = sanitizeString(req.body?.cancelledByName, 80);
      if (rawAuthorizer.length < 2) {
        res.status(400).json({
          error: 'يرجى اختيار اسم المالك أو أحد المشرفين لتوثيق علمه بإلغاء الطلب.',
        });
        return;
      }
      const ownerUser = db.users.find((u) => u.id === rest.ownerId);
      const restSupervisors = db.supervisors.filter((s) => s.restaurantId === rest.id);
      const matchedSup = restSupervisors.find(
        (s) => s.name.trim().toLowerCase() === rawAuthorizer.toLowerCase()
      );
      const matchesOwner =
        Boolean(ownerUser?.name) && ownerUser!.name.trim().toLowerCase() === rawAuthorizer.toLowerCase();

      if (matchesOwner) {
        resolvedCancelledByName = ownerUser!.name;
        resolvedCancelledByRole = 'owner';
      } else if (matchedSup) {
        resolvedCancelledByName = matchedSup.name;
        resolvedCancelledByRole = 'supervisor';
      } else if (ownerUser || restSupervisors.length > 0) {
        res.status(400).json({
          error: 'يرجى اختيار اسم المالك أو أحد المشرفين المسجلين لهذا المطعم.',
        });
        return;
      } else {
        resolvedCancelledByName = rawAuthorizer;
        resolvedCancelledByRole = req.body?.cancelledByRole === 'supervisor' ? 'supervisor' : 'owner';
      }
    }

    const now = new Date().toISOString();
    const updated = await mutateDb((draft) => {
      const target = draft.orders.find((o) => o.id === id)!;
      if (target.status === 'cancelled' || target.status === 'completed') {
        return { order: target, queuedCashierJob: undefined as CloudPrintJob | undefined };
      }
      if (!target.invoiceNumber) {
        target.invoiceNumber = generateInvoiceNumber(rest, target);
      }
      if (validStatus) {
        target.status = validStatus;
        if (
          (validStatus === 'accepted' ||
            validStatus === 'preparing' ||
            validStatus === 'ready' ||
            validStatus === 'out_for_delivery' ||
            validStatus === 'completed') &&
          !target.acceptedAt
        ) {
          target.acceptedAt = now;
        }
        if (validStatus === 'out_for_delivery') {
          if (!target.outForDeliveryAt) target.outForDeliveryAt = now;
          if (!target.driverName && rest.defaultDriverName) target.driverName = rest.defaultDriverName;
          if (!target.driverPhone && rest.defaultDriverPhone) target.driverPhone = rest.defaultDriverPhone;
          if (!target.estimatedMinutes) target.estimatedMinutes = 25;
        }
        if (validStatus === 'completed' && !target.completedAt) {
          target.completedAt = now;
        }
        if (validStatus === 'cancelled') {
          target.cancelledAt = now;
          target.cancelledByName = resolvedCancelledByName;
          target.cancelledByRole = resolvedCancelledByRole;
          draft.notifications.push({
            id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
            restaurantId: rest.id,
            type: 'order',
            title: `تم إلغاء الطلب #${target.orderNumber}`,
            message: `بمعرفة ${
              resolvedCancelledByRole === 'supervisor' ? 'المشرف' : 'المالك'
            }: ${resolvedCancelledByName} — ${rest.currency}${target.grandTotal.toFixed(2)}`,
            read: false,
            refId: target.id,
            createdAt: now,
          });
        }
      }
      if (req.body?.driverName !== undefined) {
        target.driverName = sanitizeString(req.body.driverName, 80) || undefined;
      }
      if (req.body?.driverPhone !== undefined) {
        target.driverPhone = sanitizeString(req.body.driverPhone, 32) || undefined;
      }
      if (req.body?.estimatedMinutes !== undefined) {
        const est = Number(req.body.estimatedMinutes);
        if (Number.isFinite(est)) {
          target.estimatedMinutes = Math.min(180, Math.max(5, Math.round(est)));
        }
      }
      target.updatedAt = now;
      let queuedCashierJob: CloudPrintJob | undefined;
      if (validStatus === 'accepted') {
        const cashierJobs = queueAutoPrintJobsForOrder(draft, rest, target, 'on_accept');
        const deptJobs = queueKitchenDepartmentPrintJobs(draft, rest, target, {
          mode: 'auto',
          event: 'on_accept',
        });
        queuedCashierJob = cashierJobs[0] || deptJobs.find((j) => j.isCashier);
      }
      return { order: target, queuedCashierJob };
    });

    const updatedOrder = updated.order;
    const queuedCashierJob = updated.queuedCashierJob;

    if (validStatus) {
      const evType = validStatus === 'cancelled' ? 'order.cancelled' : 'order.status';
      void dispatchPosWebhookForOrder({
        restaurantId: rest.id,
        order: updatedOrder,
        eventType: evType,
      })
        .then(() => {
          if (validStatus === 'accepted' || validStatus === 'completed') {
            return dispatchPosWebhookForOrder({
              restaurantId: rest.id,
              order: updatedOrder,
              eventType: 'invoice.issued',
            });
          }
          return null;
        })
        .catch(() => undefined);
    } else if (
      req.body?.driverName !== undefined ||
      req.body?.driverPhone !== undefined ||
      req.body?.estimatedMinutes !== undefined
    ) {
      void dispatchPosWebhookForOrder({
        restaurantId: rest.id,
        order: updatedOrder,
        eventType: 'order.updated',
      }).catch(() => undefined);
    }

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({
      order: updatedOrder,
      cashierJobQueued: Boolean(queuedCashierJob),
      cashierPrintJobId: queuedCashierJob?.id,
    });
  });

  // Reservations Status Update (Owner / Supervisor)
  app.patch('/api/reservations/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const statusRaw = req.body?.status;
    const cancelReason = sanitizeString(req.body?.cancelReason, 200);
    const validStatus: ReservationStatus | null =
      statusRaw === 'pending' || statusRaw === 'confirmed' || statusRaw === 'cancelled'
        ? statusRaw
        : null;
    if (!validStatus) {
      res.status(400).json({ error: 'حالة الحجز غير صالحة.' });
      return;
    }

    const db = readDb();
    const existing = db.reservations.find((r) => r.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الحجز غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && hasRestaurantPermission(db, r, req.auth!.sub, 'manageTables'));
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل هذا الحجز.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(402).json({ error: 'انتهت الفترة التجريبية (7 أيام). يرجى الاشتراك لإدارة الحجوزات.' });
      return;
    }

    const updated = await mutateDb((draft) => {
      const target = draft.reservations.find((r) => r.id === id)!;
      target.status = validStatus;
      if (validStatus === 'cancelled' && cancelReason) {
        target.cancelReason = cancelReason;
      }
      if (validStatus === 'confirmed') {
        const dur = target.durationMinutes || 90;
        const currentEndMs = target.endsAt ? new Date(target.endsAt).getTime() : 0;
        if (!currentEndMs || currentEndMs < Date.now()) {
          target.endsAt = new Date(Date.now() + dur * 60_000).toISOString();
        }
      }
      const tbl = draft.tables.find((t) => t.id === target.tableId);
      if (tbl) {
        tbl.status = validStatus === 'cancelled' ? 'available' : 'reserved';
      }
      return target;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ reservation: updated });
  });

  // Mark notifications read (Owner / Supervisor)
  app.post('/api/notifications/mark-read', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }

    await mutateDb((draft) => {
      for (const n of draft.notifications) {
        if (n.restaurantId === rest.id) {
          n.read = true;
        }
      }
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ ok: true });
  });

  // Delete single notification (Owner / Supervisor)
  app.delete('/api/notifications/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.notifications.find((n) => n.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الإشعار غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا الإشعار.' });
      return;
    }

    await mutateDb((draft) => {
      draft.notifications = draft.notifications.filter((n) => n.id !== id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ deleted: true });
  });

  // Clear all notifications for a restaurant (Owner / Supervisor)
  app.delete('/api/notifications', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.query?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }

    await mutateDb((draft) => {
      draft.notifications = draft.notifications.filter((n) => n.restaurantId !== rest.id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ cleared: true });
  });

  // Restaurant Supervisors CRUD (Owner can add up to 3 supervisors with credentials & permissions; owner-only edit/remove)
  app.post('/api/supervisors', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const name = sanitizeString(req.body?.name, 80);
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const phone = sanitizeString(req.body?.phone, 32);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const permissions = sanitizeSupervisorPermissions(req.body?.permissions);

    if (
      !restaurantId ||
      name.length < 2 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      normalizeDigits(phone).length < 6
    ) {
      res.status(400).json({ error: 'يرجى إدخال اسم المشرف، رقم هاتفه الصحيح، وبريده الإلكتروني.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'فقط المالك الأصلي للمطعم يمكنه إضافة المشرفين.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف إدارة المشرفين حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }
    const existingForRest = db.supervisors.filter((s) => s.restaurantId === rest.id);
    if (existingForRest.length >= MAX_SUPERVISORS_PER_RESTAURANT) {
      res.status(400).json({
        error: `وصلت للحد الأقصى للمشرفين (${MAX_SUPERVISORS_PER_RESTAURANT} مشرفين مع المالك لإدارة المنيو).`,
      });
      return;
    }
    const ownerUser = db.users.find((u) => u.id === rest.ownerId);
    if (ownerUser && ownerUser.email.toLowerCase() === email) {
      res.status(400).json({ error: 'لا يمكن إضافة بريد المالك كمشرف.' });
      return;
    }
    if (existingForRest.some((s) => s.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'هذا البريد مضاف كمشرف لهذا المطعم مسبقاً.' });
      return;
    }

    const existingUser = db.users.find((u) => u.email.toLowerCase() === email);
    if (!existingUser && (password.length < 6 || password.length > 100)) {
      res.status(400).json({ error: 'يرجى تعيين كلمة مرور للمشرف من 6 أحرف على الأقل.' });
      return;
    }

    const now = new Date().toISOString();
    const inviteCode = `SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    let userId = existingUser?.id;
    let newUserRecord: DatabaseSchema['users'][number] | null = null;

    if (!existingUser) {
      userId = `usr_${crypto.randomUUID().slice(0, 10)}`;
      const { hash, salt } = hashPassword(password);
      newUserRecord = {
        id: userId,
        email,
        name,
        phone,
        passwordHash: hash,
        salt,
        provider: 'email',
        role: 'restaurant_owner',
        createdAt: now,
      };
    }

    const supervisor: RestaurantSupervisor = {
      id: `sup_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      ownerId: rest.ownerId,
      userId,
      name,
      email,
      phone,
      permissions,
      inviteCode,
      status: 'active',
      createdAt: now,
      acceptedAt: now,
    };

    await mutateDb((draft) => {
      if (newUserRecord) {
        draft.users.push(newUserRecord);
      } else if (existingUser) {
        const u = draft.users.find((x) => x.id === existingUser.id);
        if (u && !u.phone) u.phone = phone;
        if (u && password.length >= 6 && !draft.restaurants.some((r) => r.ownerId === u.id)) {
          const { hash, salt } = hashPassword(password);
          u.passwordHash = hash;
          u.salt = salt;
          u.provider = 'email';
        }
      }
      draft.supervisors.push(supervisor);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ supervisor });
  });

  app.patch('/api/supervisors/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.supervisors.find((s) => s.id === id);
    if (!existing) {
      res.status(404).json({ error: 'المشرف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'تعديل صلاحيات المشرفين صلاحية حصرية للمالك الأصلي للمطعم فقط.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل المشرفين حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const nextName = req.body?.name !== undefined ? sanitizeString(req.body.name, 80) : existing.name;
    const nextPhone = req.body?.phone !== undefined ? sanitizeString(req.body.phone, 32) : existing.phone || '';
    const nextPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (nextName.length < 2) {
      res.status(400).json({ error: 'اسم المشرف مطلوب.' });
      return;
    }
    if (nextPhone && normalizeDigits(nextPhone).length < 6) {
      res.status(400).json({ error: 'رقم هاتف المشرف غير صالح.' });
      return;
    }
    if (nextPassword && (nextPassword.length < 6 || nextPassword.length > 100)) {
      res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }
    const nextPermissions =
      req.body?.permissions !== undefined
        ? sanitizeSupervisorPermissions(req.body.permissions)
        : existing.permissions;

    const updated = await mutateDb((draft) => {
      const sup = draft.supervisors.find((s) => s.id === id)!;
      sup.name = nextName;
      sup.phone = nextPhone;
      if (nextPermissions) sup.permissions = nextPermissions;
      if (sup.userId) {
        const u = draft.users.find((x) => x.id === sup.userId);
        if (u) {
          u.name = nextName;
          if (nextPhone) u.phone = nextPhone;
          if (nextPassword && !draft.restaurants.some((r) => r.ownerId === u.id)) {
            const { hash, salt } = hashPassword(nextPassword);
            u.passwordHash = hash;
            u.salt = salt;
            u.provider = 'email';
          }
        }
      }
      return sup;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ supervisor: updated });
  });

  app.delete('/api/supervisors/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.supervisors.find((s) => s.id === id);
    if (!existing) {
      res.status(404).json({ error: 'المشرف غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'إزالة المشرفين صلاحية حصرية للمالك الأصلي للمطعم فقط.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل الفريق حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    await mutateDb((draft) => {
      draft.supervisors = draft.supervisors.filter((s) => s.id !== id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ deleted: true });
  });

  app.post('/api/supervisors/accept-invite', requireAuth, async (req: AuthedRequest, res) => {
    const inviteCode = sanitizeString(req.body?.inviteCode, 32).toUpperCase();
    const db = readDb();
    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لقبول الدعوة.' });
      return;
    }

    const target = db.supervisors.find(
      (s) =>
        (inviteCode && s.inviteCode.toUpperCase() === inviteCode) ||
        s.email.toLowerCase() === user.email.toLowerCase()
    );
    if (!target) {
      res.status(404).json({ error: 'لم يتم العثور على دعوة إشراف مطابقة.' });
      return;
    }
    if (target.email.toLowerCase() !== user.email.toLowerCase()) {
      res.status(403).json({
        error: `هذه الدعوة مخصصة للبريد (${target.email}) وليس لبريد حسابك الحالي.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const updated = await mutateDb((draft) => {
      const sup = draft.supervisors.find((s) => s.id === target.id)!;
      sup.userId = user.id;
      sup.status = 'active';
      sup.acceptedAt = sup.acceptedAt || now;
      return sup;
    });

    scheduleCloudSyncForUser(target.ownerId);
    res.json({ supervisor: updated });
  });

  // Restaurant Waiters CRUD (with auto-generated unique platform waiter code W-1001)
  app.post('/api/waiters', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const name = sanitizeString(req.body?.name, 80);
    const phone = sanitizeString(req.body?.phone, 32);

    if (!restaurantId || name.length < 2 || phone.length < 5) {
      res.status(400).json({ error: 'يرجى إدخال اسم الويتر ورقم هاتفه بشكل صحيح.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageWaiters')) {
      res.status(403).json({ error: 'غير مصرح لك بإضافة ويتر لهذا المطعم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف إدارة فريق الويتر حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const existingNums = db.waiters
      .filter((w) => w.restaurantId === rest.id)
      .map((w) => Number.parseInt(w.waiterCode.replace(/[^\d]/g, ''), 10))
      .filter((n) => Number.isFinite(n));
    const nextCodeNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1001;
    const waiterCode = `W-${nextCodeNum}`;

    const waiter: RestaurantWaiter = {
      id: `wtr_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      name,
      phone,
      waiterCode,
      active: true,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((draft) => {
      draft.waiters.push(waiter);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ waiter });
  });

  app.delete('/api/waiters/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.waiters.find((w) => w.id === id);
    if (!existing) {
      res.status(404).json({ error: 'الويتر غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageWaiters')) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا الويتر.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل فريق الويتر حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    await mutateDb((draft) => {
      draft.waiters = draft.waiters.filter((w) => w.id !== id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ deleted: true });
  });

  // Restaurant Delivery Drivers CRUD (Full Name + Phone, unlimited team members)
  app.post('/api/drivers', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const name = sanitizeString(req.body?.name, 80);
    const phone = sanitizeString(req.body?.phone, 32);

    if (!restaurantId || name.length < 2 || phone.length < 5) {
      res.status(400).json({ error: 'يرجى إدخال الاسم الكامل لمندوب الدلفري ورقم هاتفه بشكل صحيح.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (
      !rest ||
      (!hasRestaurantPermission(db, rest, req.auth!.sub, 'manageOrders') &&
        !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings'))
    ) {
      res.status(403).json({ error: 'غير مصرح لك بإضافة مندوبي دلفري لهذا المطعم.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف إدارة مندوبي التوصيل حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    const driver: RestaurantDriver = {
      id: `drv_${crypto.randomUUID().slice(0, 8)}`,
      restaurantId: rest.id,
      name,
      phone,
      active: true,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((draft) => {
      if (!Array.isArray(draft.drivers)) draft.drivers = [];
      draft.drivers.push(driver);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.status(201).json({ driver });
  });

  app.delete('/api/drivers/:id', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = (db.drivers || []).find((d) => d.id === id);
    if (!existing) {
      res.status(404).json({ error: 'مندوب التوصيل غير موجود.' });
      return;
    }
    const rest = db.restaurants.find((r) => r.id === existing.restaurantId && canManageRestaurant(db, r, req.auth!.sub));
    if (
      !rest ||
      (!hasRestaurantPermission(db, rest, req.auth!.sub, 'manageOrders') &&
        !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings'))
    ) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا المندوب.' });
      return;
    }
    if (getRestaurantAccessState(rest).isExpired) {
      res.status(403).json({
        error: 'انتهى الاشتراك — تم إيقاف تعديل مندوبي التوصيل حتى يتم تجديد الاشتراك.',
        upgradeRequired: true,
      });
      return;
    }

    await mutateDb((draft) => {
      draft.drivers = (draft.drivers || []).filter((d) => d.id !== id);
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ deleted: true });
  });

  // Verify PayPal API connectivity (safe boolean check — zero secrets exposed)
  app.get('/api/paypal/status', async (_req, res) => {
    const { clientId, clientSecret, mode } = getEffectivePayPalConfig();
    if (!clientId || !clientSecret) {
      res.json({ configured: false, mode, verified: false });
      return;
    }
    try {
      await getPayPalAccessToken(clientId, clientSecret, mode);
      res.json({ configured: true, mode, verified: true });
    } catch {
      res.json({ configured: true, mode, verified: false });
    }
  });

  interface PendingPayPalOrderMeta {
    restaurantId: string;
    planId: PlanId;
    billingCycle: BillingCycle;
    originalAmount: number;
    finalAmount: number;
    promoCode?: string;
    discountPercent?: number;
    createdAt: number;
  }
  const pendingPayPalOrders = new Map<string, PendingPayPalOrderMeta>();

  function normalizePromoInput(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  }

  function computeDiscountedPlanAmount(
    originalAmount: number,
    discountPercent: number
  ): { discountPercent: number; discountAmount: number; finalAmount: number } {
    const pct = Math.min(95, Math.max(1, Math.round(discountPercent)));
    const discountAmount = Number(((originalAmount * pct) / 100).toFixed(2));
    const finalAmount = Math.max(0.5, Number((originalAmount - discountAmount).toFixed(2)));
    return { discountPercent: pct, discountAmount, finalAmount };
  }

  function resolvePlanPricingWithPromo(
    db: DatabaseSchema,
    planIdRaw: string,
    billingCycleRaw: string,
    rawPromoCode?: unknown
  ):
    | {
        ok: true;
        planId: PlanId;
        billingCycle: BillingCycle;
        originalAmount: number;
        discountAmount: number;
        finalAmount: number;
        discountPercent: number;
        promo: PromoCode | null;
      }
    | { ok: false; error: string } {
    const planCheck = isValidPlanAndCycle(planIdRaw, billingCycleRaw);
    if (!planCheck) {
      return { ok: false, error: 'الباقة أو دورة الفوترة غير صالحة.' };
    }
    const rawStr = typeof rawPromoCode === 'string' ? rawPromoCode.trim() : '';
    if (!rawStr) {
      return {
        ok: true,
        planId: planCheck.planId,
        billingCycle: planCheck.billingCycle,
        originalAmount: planCheck.amount,
        discountAmount: 0,
        finalAmount: planCheck.amount,
        discountPercent: 0,
        promo: null,
      };
    }

    const code = normalizePromoInput(rawStr);
    if (code.length < 3 || code !== rawStr.toUpperCase()) {
      return { ok: false, error: 'صيغة كود الخصم غير صالحة.' };
    }
    const promo = (db.platformSettings.promoCodes || []).find(
      (p) => p.code.toUpperCase() === code
    );
    if (!promo) {
      return { ok: false, error: 'كود الخصم غير موجود أو غير صحيح.' };
    }
    if (!promo.active) {
      return { ok: false, error: 'تم إيقاف كود الخصم هذا من قِبل إدارة المنصة.' };
    }
    if (promo.expiresAt && !Number.isNaN(Date.parse(promo.expiresAt))) {
      if (Date.parse(promo.expiresAt) <= Date.now()) {
        return { ok: false, error: 'انتهت صلاحية كود الخصم.' };
      }
    }
    if (
      typeof promo.maxUses === 'number' &&
      promo.maxUses > 0 &&
      (promo.usedCount || 0) >= promo.maxUses
    ) {
      return { ok: false, error: 'تم استنفاد الحد الأقصى لاستخدام كود الخصم.' };
    }

    const calc = computeDiscountedPlanAmount(planCheck.amount, promo.discountPercent);
    return {
      ok: true,
      planId: planCheck.planId,
      billingCycle: planCheck.billingCycle,
      originalAmount: planCheck.amount,
      discountAmount: calc.discountAmount,
      finalAmount: calc.finalAmount,
      discountPercent: calc.discountPercent,
      promo,
    };
  }

  // Validate Promo Code before checkout (Authenticated restaurant owner)
  app.post('/api/paypal/validate-promo', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    const pricing = resolvePlanPricingWithPromo(
      db,
      String(req.body?.planId || ''),
      String(req.body?.billingCycle || ''),
      req.body?.promoCode
    );
    if (!pricing.ok) {
      res.status(400).json({ error: pricing.error });
      return;
    }
    if (!pricing.promo) {
      res.status(400).json({ error: 'يرجى إدخال كود الخصم أولاً.' });
      return;
    }
    res.json({
      valid: true,
      code: pricing.promo.code,
      discountPercent: pricing.discountPercent,
      originalAmount: pricing.originalAmount,
      discountAmount: pricing.discountAmount,
      finalAmount: pricing.finalAmount,
      note: pricing.promo.note || '',
    });
  });

  // PayPal Create Order (server-side price calculation + promo discount + hosted checkout URL)
  app.post('/api/paypal/create-order', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const pricing = resolvePlanPricingWithPromo(
      db,
      String(req.body?.planId || ''),
      String(req.body?.billingCycle || ''),
      req.body?.promoCode
    );

    if (!restaurantId) {
      res.status(400).json({ error: 'بيانات المطعم غير صالحة.' });
      return;
    }
    if (!pricing.ok) {
      res.status(400).json({ error: pricing.error });
      return;
    }

    const rest = db.restaurants.find((r) => r.id === restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'المطعم غير موجود أو لا تملك صلاحية ترقيته.' });
      return;
    }

    const { clientId, clientSecret, mode } = getEffectivePayPalConfig();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'مفاتيح PayPal السرية غير مضافة في البيئة بعد.',
        needsPayPalSetup: true,
      });
      return;
    }

    try {
      const accessToken = await getPayPalAccessToken(clientId, clientSecret, mode);
      const base = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
      const inlineSdk = Boolean(req.body?.inlineSdk);
      const returnUrl =
        !inlineSdk && typeof req.body?.returnUrl === 'string' && isSafeHttpUrl(req.body.returnUrl)
          ? req.body.returnUrl.trim()
          : undefined;
      const cancelUrl =
        !inlineSdk && typeof req.body?.cancelUrl === 'string' && isSafeHttpUrl(req.body.cancelUrl)
          ? req.body.cancelUrl.trim()
          : returnUrl;

      const referenceId = pricing.promo
        ? `${rest.id}:${pricing.planId}:${pricing.billingCycle}:${pricing.promo.code}`
        : `${rest.id}:${pricing.planId}:${pricing.billingCycle}`;
      const description = pricing.promo
        ? `Menu Plus ${pricing.planId.toUpperCase()} (${pricing.billingCycle}) - ${pricing.promo.code}`
        : `Menu Plus ${pricing.planId.toUpperCase()} (${pricing.billingCycle})`;

      const applicationContext: Record<string, string> = {
        brand_name: 'Menu Plus',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'PAY_NOW',
      };
      if (returnUrl) {
        applicationContext.landing_page = 'BILLING';
        applicationContext.return_url = returnUrl;
        applicationContext.cancel_url = cancelUrl || returnUrl;
      }

      const orderRes = await fetch(`${base}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: referenceId,
              description,
              amount: {
                currency_code: 'USD',
                value: pricing.finalAmount.toFixed(2),
              },
            },
          ],
          application_context: applicationContext,
        }),
      });

      const orderData = (await orderRes.json()) as {
        id?: string;
        message?: string;
        details?: Array<{ issue?: string; description?: string }>;
        links?: { rel: string; href: string }[];
      };

      if (!orderRes.ok || !orderData.id) {
        const ppMsg =
          orderData.details?.[0]?.description ||
          orderData.message ||
          'تعذر إنشاء طلب الدفع عبر PayPal.';
        res.status(502).json({ error: ppMsg, issue: orderData.details?.[0]?.issue });
        return;
      }

      if (pendingPayPalOrders.size > 500) {
        const oldestKey = pendingPayPalOrders.keys().next().value;
        if (oldestKey) pendingPayPalOrders.delete(oldestKey);
      }
      pendingPayPalOrders.set(orderData.id, {
        restaurantId: rest.id,
        planId: pricing.planId,
        billingCycle: pricing.billingCycle,
        originalAmount: pricing.originalAmount,
        finalAmount: pricing.finalAmount,
        promoCode: pricing.promo?.code,
        discountPercent: pricing.promo ? pricing.discountPercent : undefined,
        createdAt: Date.now(),
      });

      const approvalUrl =
        orderData.links?.find((l) => l.rel === 'payer-action' || l.rel === 'approve')?.href || null;
      res.json({
        orderId: orderData.id,
        approvalUrl,
        amount: pricing.finalAmount,
        originalAmount: pricing.originalAmount,
        discountPercent: pricing.discountPercent,
        promoCode: pricing.promo?.code || null,
        mode,
      });
    } catch {
      res.status(502).json({ error: 'فشل الاتصال ببوابة PayPal.' });
    }
  });

  interface PayPalPurchaseUnit {
    reference_id?: string;
    amount?: { currency_code?: string; value?: string };
    payments?: {
      captures?: Array<{
        id?: string;
        status?: string;
        amount?: { currency_code?: string; value?: string };
      }>;
    };
  }
  interface PayPalOrderPayload {
    id?: string;
    status?: string;
    message?: string;
    details?: Array<{ issue?: string; description?: string }>;
    purchase_units?: PayPalPurchaseUnit[];
  }

  function assertPayPalOrderMatchesPlan(
    orderPayload: PayPalOrderPayload,
    restaurantId: string,
    planCheck: { planId: PlanId; billingCycle: BillingCycle; amount: number; promoCode?: string }
  ): void {
    const pu = orderPayload.purchase_units?.[0];
    if (!pu) return;
    if (pu.reference_id) {
      const expectedRef = planCheck.promoCode
        ? `${restaurantId}:${planCheck.planId}:${planCheck.billingCycle}:${planCheck.promoCode}`
        : `${restaurantId}:${planCheck.planId}:${planCheck.billingCycle}`;
      if (pu.reference_id !== expectedRef) {
        throw new Error('بيانات طلب PayPal لا تطابق المطعم أو الباقة المختارة.');
      }
    }
    const paidAmountObj = pu.payments?.captures?.[0]?.amount || pu.amount;
    if (paidAmountObj?.value !== undefined) {
      const paidVal = Number(paidAmountObj.value);
      const currency = (paidAmountObj.currency_code || 'USD').toUpperCase();
      if (currency !== 'USD' || !Number.isFinite(paidVal) || paidVal + 0.001 < planCheck.amount) {
        throw new Error('قيمة الدفع في PayPal لا تطابق سعر الباقة المطلوبة.');
      }
    }
    const captureStatus = pu.payments?.captures?.[0]?.status;
    if (captureStatus && captureStatus !== 'COMPLETED') {
      throw new Error('لم يكتمل تحصيل المبلغ في PayPal بعد.');
    }
  }

  function resolveExpectedOrderCheck(
    db: DatabaseSchema,
    orderId: string,
    restaurantId: string,
    basePlan: { planId: PlanId; billingCycle: BillingCycle; amount: number },
    orderPayload: PayPalOrderPayload,
    clientPromoRaw?: unknown
  ): {
    planId: PlanId;
    billingCycle: BillingCycle;
    amount: number;
    originalAmount: number;
    promoCode?: string;
    discountPercent?: number;
  } {
    const pending = pendingPayPalOrders.get(orderId);
    if (
      pending &&
      pending.restaurantId === restaurantId &&
      pending.planId === basePlan.planId &&
      pending.billingCycle === basePlan.billingCycle
    ) {
      return {
        planId: pending.planId,
        billingCycle: pending.billingCycle,
        amount: pending.finalAmount,
        originalAmount: pending.originalAmount,
        promoCode: pending.promoCode,
        discountPercent: pending.discountPercent,
      };
    }

    const refId = sanitizeString(orderPayload.purchase_units?.[0]?.reference_id, 140);
    const refParts = refId.split(':');
    const refPromo = refParts.length >= 4 ? normalizePromoInput(refParts[3]) : '';
    const candidatePromo = refPromo || normalizePromoInput(clientPromoRaw);

    if (candidatePromo) {
      const matchedPromo = (db.platformSettings.promoCodes || []).find(
        (p) => p.code.toUpperCase() === candidatePromo
      );
      if (!matchedPromo) {
        throw new Error('كود الخصم المرتبط بطلب الدفع غير صالح.');
      }
      const calc = computeDiscountedPlanAmount(basePlan.amount, matchedPromo.discountPercent);
      return {
        planId: basePlan.planId,
        billingCycle: basePlan.billingCycle,
        amount: calc.finalAmount,
        originalAmount: basePlan.amount,
        promoCode: matchedPromo.code,
        discountPercent: calc.discountPercent,
      };
    }

    return {
      planId: basePlan.planId,
      billingCycle: basePlan.billingCycle,
      amount: basePlan.amount,
      originalAmount: basePlan.amount,
    };
  }

  // Shared helper for PayPal Capture / Verify (idempotent & amount/reference verified)
  async function finalizePayPalOrderCapture(params: {
    userId: string;
    restaurantId: string;
    orderId: string;
    planCheck: { planId: PlanId; billingCycle: BillingCycle; amount: number };
    promoCodeHint?: unknown;
    prefetchedOrder?: PayPalOrderPayload;
  }): Promise<{ restaurant: Restaurant; payment: PaymentRecord }> {
    const db = readDb();
    const existingPayment = db.payments.find((p) => p.paypalOrderId === params.orderId);
    const existingRest = db.restaurants.find((r) => r.id === params.restaurantId)!;
    if (existingPayment) {
      return { restaurant: existingRest, payment: existingPayment };
    }

    const { clientId, clientSecret, mode } = getEffectivePayPalConfig();
    if (!clientId || !clientSecret) {
      throw new Error('مفاتيح PayPal غير مكونة.');
    }

    const accessToken = await getPayPalAccessToken(clientId, clientSecret, mode);
    const base = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

    let checkData: PayPalOrderPayload;
    if (params.prefetchedOrder) {
      checkData = params.prefetchedOrder;
    } else {
      const checkRes = await fetch(`${base}/v2/checkout/orders/${encodeURIComponent(params.orderId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!checkRes.ok) {
        throw new Error('تعذر التحقق من حالة الدفع لدى PayPal.');
      }
      checkData = (await checkRes.json()) as PayPalOrderPayload;
    }

    const expectedCheck = resolveExpectedOrderCheck(
      db,
      params.orderId,
      params.restaurantId,
      params.planCheck,
      checkData,
      params.promoCodeHint
    );

    assertPayPalOrderMatchesPlan(checkData, params.restaurantId, expectedCheck);

    if (checkData.status !== 'COMPLETED') {
      if (checkData.status !== 'APPROVED') {
        throw new Error('لم يكتمل الدفع في صفحة PayPal بعد. يرجى إتمام الدفع أو البطاقة في نافذة PayPal ثم المحاولة مجدداً.');
      }
      const capRes = await fetch(
        `${base}/v2/checkout/orders/${encodeURIComponent(params.orderId)}/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: '{}',
        }
      );
      const capData = (await capRes.json()) as PayPalOrderPayload;
      if (!capRes.ok || capData.status !== 'COMPLETED') {
        const issue = capData.details?.[0]?.issue || '';
        const detailDesc = capData.details?.[0]?.description || capData.message || '';
        const err = new Error(
          issue === 'INSTRUMENT_DECLINED'
            ? 'تم رفض البطاقة أو وسيلة الدفع من البنك، يرجى استخدام بطاقة أخرى أو المحاولة مجدداً.'
            : detailDesc
            ? `لم تكتمل عملية تأكيد الدفع في PayPal (${detailDesc}).`
            : 'لم تكتمل عملية تأكيد الدفع في PayPal بعد.'
        ) as Error & { issue?: string; instrumentDeclined?: boolean };
        err.issue = issue;
        err.instrumentDeclined = issue === 'INSTRUMENT_DECLINED';
        throw err;
      }
      assertPayPalOrderMatchesPlan(capData, params.restaurantId, expectedCheck);
    }

    const days = expectedCheck.billingCycle === 'annual' ? 365 : 30;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const payment: PaymentRecord = {
      id: `pay_${crypto.randomUUID().slice(0, 8)}`,
      userId: params.userId,
      restaurantId: params.restaurantId,
      planId: expectedCheck.planId,
      billingCycle: expectedCheck.billingCycle,
      amount: expectedCheck.amount,
      ...(expectedCheck.promoCode
        ? {
            originalAmount: expectedCheck.originalAmount,
            discountPercent: expectedCheck.discountPercent,
            promoCode: expectedCheck.promoCode,
          }
        : {}),
      currency: 'USD',
      provider: 'paypal',
      paypalOrderId: params.orderId,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };

    const updated = await mutateDb((draft) => {
      const recheck = draft.payments.find((p) => p.paypalOrderId === params.orderId);
      const target = draft.restaurants.find((r) => r.id === params.restaurantId)!;
      if (recheck) {
        return target;
      }
      target.planId = expectedCheck.planId;
      target.billingCycle = expectedCheck.billingCycle;
      target.subscriptionStatus = 'active';
      target.subscriptionExpiresAt = expiresAt;
      if (expectedCheck.promoCode && Array.isArray(draft.platformSettings.promoCodes)) {
        const promoTarget = draft.platformSettings.promoCodes.find(
          (pr) => pr.code.toUpperCase() === expectedCheck.promoCode!.toUpperCase()
        );
        if (promoTarget) {
          promoTarget.usedCount = (promoTarget.usedCount || 0) + 1;
        }
      }
      draft.payments.push(payment);
      return target;
    });

    pendingPayPalOrders.delete(params.orderId);
    if (expectedCheck.promoCode) {
      const fbCfg = getEffectiveFirebaseConfig();
      if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
        await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
      }
    }

    return { restaurant: updated, payment };
  }

  // PayPal Capture Order & Activate Subscription
  app.post('/api/paypal/capture-order', requireAuth, async (req: AuthedRequest, res) => {
    const fbSess = await captureFirebaseHeaderSession(req, req.auth!.sub, req.auth!.email);
    const orderId = sanitizeString(req.body?.orderId, 80);
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const planCheck = isValidPlanAndCycle(String(req.body?.planId || ''), String(req.body?.billingCycle || ''));

    if (!orderId || !restaurantId || !planCheck) {
      res.status(400).json({ error: 'بيانات تأكيد الدفع غير مكتملة.' });
      return;
    }

    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'المطعم غير صالح.' });
      return;
    }

    try {
      const result = await finalizePayPalOrderCapture({
        userId: req.auth!.sub,
        restaurantId: rest.id,
        orderId,
        planCheck,
        promoCodeHint: req.body?.promoCode,
      });
      await awaitCloudSyncBounded(
        req.auth!.sub,
        2500,
        fbSess?.firebaseUid,
        fbSess?.idToken
      );
      res.json(result);
    } catch (err) {
      const typedErr = err as Error & { issue?: string; instrumentDeclined?: boolean };
      res.status(400).json({
        error: typedErr instanceof Error ? typedErr.message : 'حدث خطأ أثناء تأكيد الدفع مع PayPal.',
        issue: typedErr?.issue,
        instrumentDeclined: Boolean(typedErr?.instrumentDeclined),
      });
    }
  });

  // Server-verified PayPal Webhook (fallback when user closes browser before return capture, plus refund/reversal revocation)
  app.post('/api/paypal/webhook', async (req, res) => {
    const eventType = sanitizeString(req.body?.event_type, 80);
    const isRevokeEvent =
      eventType === 'PAYMENT.CAPTURE.REFUNDED' || eventType === 'PAYMENT.CAPTURE.REVERSED';
    if (
      eventType !== 'CHECKOUT.ORDER.APPROVED' &&
      eventType !== 'CHECKOUT.ORDER.COMPLETED' &&
      eventType !== 'PAYMENT.CAPTURE.COMPLETED' &&
      !isRevokeEvent
    ) {
      res.json({ ok: true, ignored: true });
      return;
    }

    const orderId =
      eventType === 'PAYMENT.CAPTURE.COMPLETED' || isRevokeEvent
        ? sanitizeString(req.body?.resource?.supplementary_data?.related_ids?.order_id, 80)
        : sanitizeString(req.body?.resource?.id, 80);
    if (!orderId) {
      res.status(400).json({ error: 'Missing PayPal order ID.' });
      return;
    }

    const { clientId, clientSecret, mode } = getEffectivePayPalConfig();
    if (!clientId || !clientSecret) {
      res.status(503).json({ error: 'PayPal not configured.' });
      return;
    }

    try {
      const accessToken = await getPayPalAccessToken(clientId, clientSecret, mode);
      const base = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
      const webhookId = (process.env.PAYPAL_WEBHOOK_ID || '').trim();
      if (webhookId) {
        const verifyRes = await fetch(`${base}/v1/notifications/verify-webhook-signature`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            auth_algo: req.headers['paypal-auth-algo'] || '',
            cert_url: req.headers['paypal-cert-url'] || '',
            transmission_id: req.headers['paypal-transmission-id'] || '',
            transmission_sig: req.headers['paypal-transmission-sig'] || '',
            transmission_time: req.headers['paypal-transmission-time'] || '',
            webhook_id: webhookId,
            webhook_event: req.body,
          }),
        });
        const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
          verification_status?: string;
        };
        if (!verifyRes.ok || verifyJson.verification_status !== 'SUCCESS') {
          res.status(401).json({ error: 'Invalid PayPal webhook signature.' });
          return;
        }
      }

      if (isRevokeEvent) {
        // Re-lock subscription immediately if PayPal capture is refunded or reversed
        const revoked = await mutateDb((draft) => {
          const pay = draft.payments.find((p) => p.paypalOrderId === orderId);
          if (!pay) return null;
          pay.status = 'failed';
          const newerCompleted = draft.payments.some(
            (p) =>
              p.restaurantId === pay.restaurantId &&
              p.status === 'completed' &&
              p.paypalOrderId !== orderId &&
              p.createdAt > pay.createdAt
          );
          if (!newerCompleted) {
            const target = draft.restaurants.find((r) => r.id === pay.restaurantId);
            if (target) {
              target.subscriptionStatus = 'expired';
              target.subscriptionExpiresAt = new Date(Date.now() - 60_000).toISOString();
              return target;
            }
          }
          return null;
        });
        if (revoked) {
          await awaitCloudSyncBounded(revoked.ownerId, 2500);
        }
        res.json({ ok: true, revoked: Boolean(revoked), orderId });
        return;
      }

      // Always verify authoritative order details directly from PayPal Orders API
      const orderRes = await fetch(`${base}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!orderRes.ok) {
        res.status(400).json({ error: 'Could not retrieve PayPal order.' });
        return;
      }
      const orderPayload = (await orderRes.json()) as PayPalOrderPayload;
      const refId = sanitizeString(orderPayload.purchase_units?.[0]?.reference_id, 140);
      const [restaurantId, planIdRaw, cycleRaw, promoRaw] = refId.split(':');
      const planCheck = isValidPlanAndCycle(planIdRaw || '', cycleRaw || '');
      if (!restaurantId || !planCheck) {
        res.json({ ok: true, ignored: true });
        return;
      }

      const db = readDb();
      const rest = db.restaurants.find((r) => r.id === restaurantId);
      if (!rest) {
        res.json({ ok: true, ignored: true });
        return;
      }

      await finalizePayPalOrderCapture({
        userId: rest.ownerId,
        restaurantId: rest.id,
        orderId,
        planCheck,
        promoCodeHint: promoRaw,
        prefetchedOrder: orderPayload,
      });
      await awaitCloudSyncBounded(rest.ownerId, 2500);
      res.json({ ok: true, activated: true, restaurantId: rest.id, planId: planCheck.planId });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'PayPal webhook processing error.',
      });
    }
  });

  // Preview free activation disabled — real PayPal checkout verification is strictly required
  app.post('/api/subscriptions/activate-preview', requireAuth, (_req: AuthedRequest, res) => {
    res.status(403).json({
      error: 'تم تعطيل التفعيل المجاني. يجب ربط بوابة PayPal الحقيقية وإتمام الدفع لتفعيل أو ترقية أي باقة.',
      requiresRealPayPal: true,
    });
  });

  // First-run Platform Admin Claim (when ADMIN_PASSCODE env is unset and no hash exists)
  app.post('/api/admin/claim', async (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(403).json({ error: 'رمز المسؤول محدد مسبقاً عبر متغيرات البيئة.' });
      return;
    }
    const db = readDb();
    if (db.platformSettings.adminPasscodeHash && db.platformSettings.adminSalt) {
      res.status(409).json({ error: 'تم تعيين رمز مسؤول المنصة مسبقاً.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ error: 'يجب أن يتكون رمز المسؤول من 6 أحرف على الأقل.' });
      return;
    }

    const { hash, salt } = hashPassword(passcode);
    await mutateDb((draft) => {
      draft.platformSettings.adminPasscodeHash = hash;
      draft.platformSettings.adminSalt = salt;
      draft.platformSettings.updatedAt = new Date().toISOString();
    });
    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      if (platformCloudSaveTimer) {
        clearTimeout(platformCloudSaveTimer);
        platformCloudSaveTimer = null;
      }
      const savedCloud = await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => false);
      if (!savedCloud) schedulePlatformCloudRetry();
    }

    const token = signToken({ sub: 'platform_admin', email: 'admin@menuplus', role: 'platform_admin' });
    res.status(201).json({ token });
  });

  // Platform Admin Login
  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'يرجى إدخال رمز مسؤول المنصة.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const db = readDb();

    let valid = false;
    if (db.platformSettings.adminPasscodeHash && db.platformSettings.adminSalt) {
      valid = verifyPassword(
        passcode,
        db.platformSettings.adminPasscodeHash,
        db.platformSettings.adminSalt
      );
    } else if (envPasscode) {
      const a = Buffer.from(passcode, 'utf-8');
      const b = Buffer.from(envPasscode, 'utf-8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!valid) {
      res.status(401).json({ error: 'رمز مسؤول المنصة غير صحيح.' });
      return;
    }

    const token = signToken({ sub: 'platform_admin', email: 'admin@menuplus', role: 'platform_admin' });
    res.json({ token });
  });

  // Change / Reset Platform Admin Passcode (requires Old Passcode + New Passcode)
  app.post('/api/admin/change-passcode', async (req, res) => {
    const oldPasscode = typeof req.body?.oldPasscode === 'string' ? req.body.oldPasscode.trim() : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';

    if (!oldPasscode) {
      res.status(400).json({ error: 'يرجى إدخال كلمة المرور القديمة.' });
      return;
    }
    if (newPasscode.length < 6 || newPasscode.length > 64) {
      res.status(400).json({ error: 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const db = readDb();

    let oldValid = false;
    if (db.platformSettings.adminPasscodeHash && db.platformSettings.adminSalt) {
      oldValid = verifyPassword(
        oldPasscode,
        db.platformSettings.adminPasscodeHash,
        db.platformSettings.adminSalt
      );
    } else if (envPasscode) {
      const a = Buffer.from(oldPasscode, 'utf-8');
      const b = Buffer.from(envPasscode, 'utf-8');
      oldValid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      res.status(400).json({ error: 'لم يتم تعيين كلمة مرور أولية بعد — اختر كلمة مرور جديدة مباشرة.' });
      return;
    }

    if (!oldValid) {
      res.status(401).json({ error: 'كلمة المرور القديمة غير صحيحة.' });
      return;
    }

    const { hash, salt } = hashPassword(newPasscode);
    await mutateDb((draft) => {
      draft.platformSettings.adminPasscodeHash = hash;
      draft.platformSettings.adminSalt = salt;
      draft.platformSettings.updatedAt = new Date().toISOString();
    });

    const verifiedAfterSave = readDb();
    if (
      !verifyPassword(
        newPasscode,
        verifiedAfterSave.platformSettings.adminPasscodeHash,
        verifiedAfterSave.platformSettings.adminSalt
      )
    ) {
      res.status(500).json({ error: 'تعذر التحقق من حفظ كلمة المرور الجديدة.' });
      return;
    }

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      if (platformCloudSaveTimer) {
        clearTimeout(platformCloudSaveTimer);
        platformCloudSaveTimer = null;
      }
      const savedCloud = await saveFullPlatformToFirestore(verifiedAfterSave, fbCfg).catch(
        () => false
      );
      if (!savedCloud) schedulePlatformCloudRetry();
    }

    const token = signToken({ sub: 'platform_admin', email: 'admin@menuplus', role: 'platform_admin' });
    res.json({ ok: true, token });
  });

  // Update Platform Integrations & Social Media Channels (Admin only)
  app.patch('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const body = req.body || {};

    const urlFields = [
      { key: 'whatsappChannelUrl', label: 'قناة واتساب' },
      { key: 'instagramUrl', label: 'إنستغرام' },
      { key: 'facebookUrl', label: 'فيسبوك' },
      { key: 'tiktokUrl', label: 'تيك توك' },
    ] as const;

    for (const f of urlFields) {
      const val = body[f.key];
      if (val !== undefined && typeof val === 'string' && val.trim() !== '' && !isSafeHttpUrl(val)) {
        res.status(400).json({ error: `رابط ${f.label} غير صالح. يجب أن يبدأ بـ https:// أو http://.` });
        return;
      }
    }

    const updated = await mutateDb((draft) => {
      const s = draft.platformSettings;
      if (body.whatsappChannelUrl !== undefined) {
        const val = String(body.whatsappChannelUrl).trim();
        if (val === '') s.whatsappChannelUrl = '';
        else if (isSafeHttpUrl(val)) s.whatsappChannelUrl = val;
      }
      if (body.supportWhatsAppNumber !== undefined) {
        const cleanDigits = sanitizeString(body.supportWhatsAppNumber, 24).replace(/[^\d]/g, '');
        if (cleanDigits.length >= 7) {
          s.supportWhatsAppNumber = cleanDigits;
        }
      }
      if (body.instagramUrl !== undefined) {
        const val = String(body.instagramUrl).trim();
        if (val === '') s.instagramUrl = '';
        else if (isSafeHttpUrl(val)) s.instagramUrl = val;
      }
      if (body.facebookUrl !== undefined) {
        const val = String(body.facebookUrl).trim();
        if (val === '') s.facebookUrl = '';
        else if (isSafeHttpUrl(val)) s.facebookUrl = val;
      }
      if (body.tiktokUrl !== undefined) {
        const val = String(body.tiktokUrl).trim();
        if (val === '') s.tiktokUrl = '';
        else if (isSafeHttpUrl(val)) s.tiktokUrl = val;
      }
      if (body.paypalMode === 'sandbox' || body.paypalMode === 'live') {
        s.paypalMode = body.paypalMode;
      }
      if (typeof body.paypalDetached === 'boolean') {
        s.paypalDetached = body.paypalDetached;
        if (body.paypalDetached) {
          s.paypalClientId = '';
        }
      }
      if (typeof body.mapsDetached === 'boolean') {
        s.mapsDetached = body.mapsDetached;
      }
      if (typeof body.orderCancellationCode === 'string') {
        const cleanCode = sanitizeString(body.orderCancellationCode, 32);
        if (cleanCode.length >= 2) {
          s.orderCancellationCode = cleanCode;
        }
      }
      s.updatedAt = new Date().toISOString();
      return s;
    });

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
    }

    res.json({
      updatedAt: updated.updatedAt,
      whatsappChannelUrl: updated.whatsappChannelUrl,
      supportWhatsAppNumber: updated.supportWhatsAppNumber || '971551608801',
      instagramUrl: updated.instagramUrl,
      facebookUrl: updated.facebookUrl || '',
      tiktokUrl: updated.tiktokUrl || '',
      orderCancellationCode: updated.orderCancellationCode || '0000',
      paypalDetached: Boolean(updated.paypalDetached),
      mapsDetached: Boolean(updated.mapsDetached),
    });
  });

  // Platform Owner Overview: Subscribers, Net Subscription Revenue, and Client Phone Numbers (Admin only)
  app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res) => {
    const db = readDb();
    const clientRestaurants = db.restaurants.filter((r) => r.ownerId !== 'system_showcase');

    let activePaidCount = 0;
    let trialCount = 0;
    let expiredCount = 0;
    let expiringSoonCount = 0;

    const subscribers = clientRestaurants
      .map((rest) => {
        const owner = db.users.find((u) => u.id === rest.ownerId);
        const access = getRestaurantAccessState(rest);
        if (access.effectiveStatus === 'active') activePaidCount += 1;
        else if (access.effectiveStatus === 'trial') trialCount += 1;
        else expiredCount += 1;

        if (access.isExpired || access.daysRemaining <= 3) {
          expiringSoonCount += 1;
        }

        const restPayments = db.payments.filter(
          (p) => p.restaurantId === rest.id && p.status === 'completed'
        );
        const totalPaid = Number(
          restPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0).toFixed(2)
        );

        return {
          restaurantId: rest.id,
          restaurantName: rest.name,
          slug: rest.slug,
          ownerId: rest.ownerId,
          ownerName: owner?.name || rest.name,
          ownerEmail: owner?.email || '',
          phone: rest.phone || owner?.phone || '',
          whatsappNumber: rest.whatsappNumber || rest.phone || owner?.phone || '',
          planId: rest.planId,
          billingCycle: rest.billingCycle,
          effectiveStatus: access.effectiveStatus,
          daysRemaining: access.daysRemaining,
          subscriptionExpiresAt: rest.subscriptionExpiresAt,
          totalPaid,
          ordersCount: db.orders.filter((o) => o.restaurantId === rest.id).length,
          itemsCount: db.menuItems.filter((i) => i.restaurantId === rest.id).length,
          viewsCount: rest.viewsCount || 0,
          kycStatus: rest.kycProfile?.verificationStatus || 'unsubmitted',
          kycBusinessName: rest.kycProfile?.legalBusinessName || '',
          createdAt: rest.createdAt,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const completedPayments = db.payments.filter((p) => p.status === 'completed');
    const totalNetRevenue = Number(
      completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0).toFixed(2)
    );
    const livePayPalRevenue = Number(
      completedPayments
        .filter((p) => p.provider === 'paypal')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0)
        .toFixed(2)
    );

    const payments = [...db.payments]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((p) => {
        const rest = db.restaurants.find((r) => r.id === p.restaurantId);
        const owner = db.users.find((u) => u.id === p.userId || (rest && u.id === rest.ownerId));
        return {
          ...p,
          restaurantName: rest?.name || 'مطعم',
          ownerName: owner?.name || rest?.name || 'مشترك',
          ownerEmail: owner?.email || '',
          ownerPhone: rest?.whatsappNumber || rest?.phone || owner?.phone || '',
        };
      });

    res.json({
      summary: {
        totalUsers: db.users.length,
        totalRestaurants: clientRestaurants.length,
        activePaidCount,
        trialCount,
        expiredCount,
        expiringSoonCount,
        totalNetRevenue,
        livePayPalRevenue,
        totalPaymentsCount: completedPayments.length,
      },
      settings: {
        orderCancellationCode: db.platformSettings.orderCancellationCode || '0000',
        paypalDetached: Boolean(db.platformSettings.paypalDetached),
        mapsDetached: Boolean(db.platformSettings.mapsDetached),
      },
      subscribers,
      payments,
      promoCodes: [...(db.platformSettings.promoCodes || [])].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    });
  });

  // Platform Owner: Verify Live PayPal Order ID or Permanently Recover Historical PayPal Ledger Record
  app.post('/api/admin/payments/recover', requireAdmin, async (req: AuthedRequest, res) => {
    const mode = req.body?.mode === 'verify_paypal' ? 'verify_paypal' : 'manual_ledger';
    const rawOrderId = sanitizeString(req.body?.paypalOrderId, 100);
    const requestedRestId = sanitizeString(req.body?.restaurantId, 60);
    const rawPlanId = String(req.body?.planId || 'pro');
    const rawCycle = String(req.body?.billingCycle || 'monthly');
    const db = readDb();

    if (mode === 'verify_paypal') {
      if (!rawOrderId) {
        res.status(400).json({ error: 'يرجى إدخال رقم عملية PayPal (Order ID).' });
        return;
      }
      const alreadyExists = db.payments.find((p) => p.paypalOrderId === rawOrderId && p.status === 'completed');
      if (alreadyExists) {
        res.status(409).json({ error: 'هذه العملية مسجلة بالفعل في سجل الأرباح المحمي.' });
        return;
      }

      const { clientId, clientSecret, mode: ppMode } = getEffectivePayPalConfig();
      if (!clientId || !clientSecret) {
        res.status(400).json({
          error: 'مفاتيح PayPal غير مكونة على الخادم حالياً للتحقق المباشر — استخدم خيار التثبيت بالسجل المالي أدناه.',
        });
        return;
      }

      try {
        const accessToken = await getPayPalAccessToken(clientId, clientSecret, ppMode);
        const base = ppMode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
        const ppRes = await fetch(`${base}/v2/checkout/orders/${encodeURIComponent(rawOrderId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const ppData = (await ppRes.json().catch(() => ({}))) as PayPalOrderPayload & {
          create_time?: string;
        };
        if (!ppRes.ok || !ppData.id) {
          res.status(404).json({ error: 'تعذر العثور على هذا الرقم في PayPal. تأكد من رقم العملية وبيئة Live/Sandbox.' });
          return;
        }
        if (ppData.status !== 'COMPLETED') {
          res.status(400).json({ error: `حالة العملية في PayPal هي ${ppData.status || 'غير مكتملة'} وليست COMPLETED.` });
          return;
        }

        const pu = ppData.purchase_units?.[0];
        const refParts = String(pu?.reference_id || '').split(':');
        const resolvedRest =
          db.restaurants.find((r) => r.id === (requestedRestId || refParts[0])) ||
          db.restaurants.find((r) => r.ownerId !== 'system_showcase');
        const planCheck =
          isValidPlanAndCycle(refParts[1] || rawPlanId, refParts[2] || rawCycle) ||
          { planId: 'pro' as PlanId, billingCycle: 'monthly' as BillingCycle, amount: 14.99 };
        const capturedVal = Number(
          pu?.payments?.captures?.[0]?.amount?.value || pu?.amount?.value || planCheck.amount
        );
        const createdAt =
          ppData.create_time && !Number.isNaN(Date.parse(ppData.create_time))
            ? new Date(ppData.create_time).toISOString()
            : new Date().toISOString();

        const rec: PaymentRecord = {
          id: `pay_${crypto.randomUUID().slice(0, 8)}`,
          userId: resolvedRest?.ownerId || 'platform_recovered',
          restaurantId: resolvedRest?.id || requestedRestId || 'platform_recovered',
          planId: planCheck.planId,
          billingCycle: planCheck.billingCycle,
          amount: Number((Number.isFinite(capturedVal) && capturedVal > 0 ? capturedVal : planCheck.amount).toFixed(2)),
          currency: 'USD',
          provider: 'paypal',
          paypalOrderId: ppData.id,
          status: 'completed',
          createdAt,
        };

        await mutateDb((draft) => {
          draft.payments.push(rec);
          if (resolvedRest) {
            const target = draft.restaurants.find((r) => r.id === resolvedRest.id);
            if (target && target.ownerId !== 'system_showcase') {
              target.planId = planCheck.planId;
              target.billingCycle = planCheck.billingCycle;
              target.subscriptionStatus = 'active';
              const days = planCheck.billingCycle === 'annual' ? 365 : 30;
              const baseMs = Math.max(Date.now(), new Date(target.subscriptionExpiresAt).getTime() || Date.now());
              const nextExp = new Date(Date.now() + days * 24 * 60 * 60 * 1000).getTime();
              if (nextExp > baseMs) {
                target.subscriptionExpiresAt = new Date(nextExp).toISOString();
              }
            }
          }
        });

        const fbCfg = getEffectiveFirebaseConfig();
        if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
          await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
        }
        res.status(201).json({ payment: rec });
        return;
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'فشل التحقق من عملية PayPal.',
        });
        return;
      }
    }

    // Mode 2: Manual / Historical Verified PayPal Ledger Recovery
    const amountNum = Number(req.body?.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 50000) {
      res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح أكبر من 0 دولار.' });
      return;
    }
    const planCheck = isValidPlanAndCycle(rawPlanId, rawCycle) || {
      planId: 'pro' as PlanId,
      billingCycle: 'monthly' as BillingCycle,
      amount: amountNum,
    };
    const resolvedRest = db.restaurants.find((r) => r.id === requestedRestId && r.ownerId !== 'system_showcase');
    const orderRef = rawOrderId || `PP-LEDGER-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    if (db.payments.some((p) => p.paypalOrderId === orderRef && p.status === 'completed')) {
      res.status(409).json({ error: 'رقم المرجع هذا مسجل مسبقاً في السجل المالي المحمي.' });
      return;
    }

    let createdAt = new Date().toISOString();
    if (typeof req.body?.createdAt === 'string' && req.body.createdAt.trim()) {
      const rawDt = req.body.createdAt.trim();
      const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(rawDt) ? `${rawDt}T12:00:00.000Z` : rawDt;
      if (!Number.isNaN(Date.parse(isoCandidate))) {
        createdAt = new Date(isoCandidate).toISOString();
      }
    }

    const rec: PaymentRecord = {
      id: `pay_${crypto.randomUUID().slice(0, 8)}`,
      userId: resolvedRest?.ownerId || 'platform_ledger',
      restaurantId: resolvedRest?.id || 'platform_ledger',
      planId: planCheck.planId,
      billingCycle: planCheck.billingCycle,
      amount: Number(amountNum.toFixed(2)),
      currency: 'USD',
      provider: 'paypal',
      paypalOrderId: orderRef,
      status: 'completed',
      createdAt,
    };

    await mutateDb((draft) => {
      draft.payments.push(rec);
    });

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
    }
    res.status(201).json({ payment: rec });
  });

  // Platform Owner Promo Codes CRUD (Admin only)
  app.post('/api/admin/promo-codes', requireAdmin, async (req: AuthedRequest, res) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const cleanCode = normalizePromoInput(rawCode);
    if (cleanCode.length < 3 || cleanCode !== rawCode) {
      res.status(400).json({
        error: 'كود الخصم يجب أن يتكون من 3 إلى 24 حرفاً/رقماً إنجليزياً بدون مسافات (مثال: SAVE25).',
      });
      return;
    }

    const discountPct = Number(req.body?.discountPercent);
    if (!Number.isFinite(discountPct) || discountPct < 1 || discountPct > 95) {
      res.status(400).json({ error: 'نسبة الخصم يجب أن تكون بين 1% و 95%.' });
      return;
    }

    const maxUsesRaw = req.body?.maxUses;
    let maxUses: number | null = null;
    if (maxUsesRaw !== undefined && maxUsesRaw !== null && maxUsesRaw !== '') {
      const parsedMax = Number(maxUsesRaw);
      if (!Number.isFinite(parsedMax) || parsedMax < 1 || parsedMax > 100000) {
        res.status(400).json({ error: 'الحد الأقصى للاستخدام يجب أن يكون رقماً صحيحاً موجباً.' });
        return;
      }
      maxUses = Math.round(parsedMax);
    }

    let expiresAt: string | null = null;
    if (typeof req.body?.expiresAt === 'string' && req.body.expiresAt.trim()) {
      const rawExp = req.body.expiresAt.trim();
      const isoExp = /^\d{4}-\d{2}-\d{2}$/.test(rawExp) ? `${rawExp}T23:59:59.999Z` : rawExp;
      if (Number.isNaN(Date.parse(isoExp))) {
        res.status(400).json({ error: 'تاريخ انتهاء الصلاحية غير صالح.' });
        return;
      }
      expiresAt = new Date(isoExp).toISOString();
    }

    const db = readDb();
    if ((db.platformSettings.promoCodes || []).some((p) => p.code.toUpperCase() === cleanCode)) {
      res.status(409).json({ error: 'كود الخصم هذا موجود مسبقاً.' });
      return;
    }

    const created: PromoCode = {
      id: `promo_${crypto.randomUUID().slice(0, 8)}`,
      code: cleanCode,
      discountPercent: Math.round(discountPct),
      active: req.body?.active !== false,
      note: sanitizeString(req.body?.note, 120),
      maxUses,
      usedCount: 0,
      expiresAt,
      createdAt: new Date().toISOString(),
    };

    const promoCodes = await mutateDb((draft) => {
      if (!Array.isArray(draft.platformSettings.promoCodes)) {
        draft.platformSettings.promoCodes = [];
      }
      draft.platformSettings.promoCodes.unshift(created);
      draft.platformSettings.updatedAt = new Date().toISOString();
      return draft.platformSettings.promoCodes;
    });

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
    }

    res.status(201).json({ promoCode: created, promoCodes });
  });

  app.patch('/api/admin/promo-codes/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = (db.platformSettings.promoCodes || []).find((p) => p.id === id);
    if (!existing) {
      res.status(404).json({ error: 'كود الخصم غير موجود.' });
      return;
    }

    if (req.body?.discountPercent !== undefined) {
      const pct = Number(req.body.discountPercent);
      if (!Number.isFinite(pct) || pct < 1 || pct > 95) {
        res.status(400).json({ error: 'نسبة الخصم يجب أن تكون بين 1% و 95%.' });
        return;
      }
    }

    let updatedPromo!: PromoCode;
    const promoCodes = await mutateDb((draft) => {
      const list = draft.platformSettings.promoCodes || [];
      const target = list.find((p) => p.id === id)!;
      if (typeof req.body?.active === 'boolean') {
        target.active = req.body.active;
      }
      if (req.body?.discountPercent !== undefined) {
        target.discountPercent = Math.round(Number(req.body.discountPercent));
      }
      if (req.body?.note !== undefined) {
        target.note = sanitizeString(req.body.note, 120);
      }
      if (req.body?.maxUses !== undefined) {
        if (req.body.maxUses === null || req.body.maxUses === '') {
          target.maxUses = null;
        } else {
          const parsedMax = Number(req.body.maxUses);
          if (Number.isFinite(parsedMax) && parsedMax >= 1) {
            target.maxUses = Math.round(parsedMax);
          }
        }
      }
      if (req.body?.expiresAt !== undefined) {
        if (!req.body.expiresAt) {
          target.expiresAt = null;
        } else if (typeof req.body.expiresAt === 'string') {
          const rawExp = req.body.expiresAt.trim();
          const isoExp = /^\d{4}-\d{2}-\d{2}$/.test(rawExp) ? `${rawExp}T23:59:59.999Z` : rawExp;
          if (!Number.isNaN(Date.parse(isoExp))) {
            target.expiresAt = new Date(isoExp).toISOString();
          }
        }
      }
      draft.platformSettings.updatedAt = new Date().toISOString();
      updatedPromo = target;
      return list;
    });

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
    }

    res.json({ promoCode: updatedPromo, promoCodes });
  });

  app.delete('/api/admin/promo-codes/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    if (!(db.platformSettings.promoCodes || []).some((p) => p.id === id)) {
      res.status(404).json({ error: 'كود الخصم غير موجود.' });
      return;
    }

    const promoCodes = await mutateDb((draft) => {
      draft.platformSettings.promoCodes = (draft.platformSettings.promoCodes || []).filter(
        (p) => p.id !== id
      );
      draft.platformSettings.updatedAt = new Date().toISOString();
      return draft.platformSettings.promoCodes;
    });

    const fbCfg = getEffectiveFirebaseConfig();
    if (fbCfg && hasFirestoreServiceAccount(fbCfg.projectId)) {
      await saveFullPlatformToFirestore(readDb(), fbCfg).catch(() => undefined);
    }

    res.json({ ok: true, promoCodes });
  });

  // Platform Owner Control: Extend or adjust a client restaurant subscription (Admin only)
  app.patch('/api/admin/restaurants/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const existing = db.restaurants.find((r) => r.id === id && r.ownerId !== 'system_showcase');
    if (!existing) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }

    const extendDaysRaw = Number(req.body?.extendDays);
    const nextPlan = req.body?.planId;
    const nextStatus = req.body?.subscriptionStatus;

    const updated = await mutateDb((draft) => {
      const target = draft.restaurants.find((r) => r.id === id)!;
      if (nextPlan === 'starter' || nextPlan === 'pro' || nextPlan === 'enterprise') {
        target.planId = nextPlan;
      }
      const hasValidExtendDays =
        Number.isFinite(extendDaysRaw) && extendDaysRaw > 0 && extendDaysRaw <= 1095;
      if (nextStatus === 'active' || nextStatus === 'trial' || nextStatus === 'expired') {
        target.subscriptionStatus = nextStatus;
        if (nextStatus === 'expired') {
          target.subscriptionExpiresAt = new Date(Date.now() - 60_000).toISOString();
        } else if (!hasValidExtendDays) {
          const curExpMs = new Date(target.subscriptionExpiresAt).getTime();
          if (!Number.isFinite(curExpMs) || curExpMs <= Date.now()) {
            const defaultDays = nextStatus === 'trial' ? 7 : 30;
            target.subscriptionExpiresAt = new Date(
              Date.now() + defaultDays * 24 * 60 * 60 * 1000
            ).toISOString();
          }
        }
      }
      if (hasValidExtendDays) {
        const baseTime = Math.max(Date.now(), new Date(target.subscriptionExpiresAt).getTime() || Date.now());
        target.subscriptionExpiresAt = new Date(
          baseTime + Math.round(extendDaysRaw) * 24 * 60 * 60 * 1000
        ).toISOString();
        if (target.subscriptionStatus === 'expired') {
          target.subscriptionStatus = 'active';
        }
      }
      return target;
    });

    await awaitCloudSyncBounded(updated.ownerId, 2000);
    res.json({ restaurant: updated });
  });

  // Merchant KYC Verification Submission (Owner only)
  app.patch('/api/restaurant/:id/kyc', requireAuth, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const db = readDb();
    const target = db.restaurants.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }
    if (target.ownerId !== req.auth!.sub) {
      res.status(403).json({ error: 'تحديث بيانات التحقق التجاري متاح لمالك المطعم الأصلي فقط.' });
      return;
    }

    const legalBusinessName = sanitizeString(req.body?.legalBusinessName, 120);
    const registrationNumber = sanitizeString(req.body?.registrationNumber, 80);
    const taxNumber = sanitizeString(req.body?.taxNumber, 80);
    const country = sanitizeString(req.body?.country, 80);
    const city = sanitizeString(req.body?.city, 80);
    const address = sanitizeString(req.body?.address, 200);
    const ownerFullName = sanitizeString(req.body?.ownerFullName, 100);
    const contactEmail = sanitizeString(req.body?.contactEmail, 120);
    const contactPhone = sanitizeString(req.body?.contactPhone, 32);

    if (legalBusinessName.length < 2 || ownerFullName.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال الاسم التجاري القانوني واسم المالك/المفوض بالتوقيع.' });
      return;
    }

    const now = new Date().toISOString();
    const updated = await mutateDb((draft) => {
      const rDraft = draft.restaurants.find((r) => r.id === id)!;
      const existingKyc = rDraft.kycProfile || {};
      const nextStatus: KycVerificationStatus =
        existingKyc.verificationStatus === 'verified' ? 'verified' : 'pending';
      rDraft.kycProfile = {
        legalBusinessName,
        registrationNumber,
        taxNumber,
        country,
        city,
        address,
        ownerFullName,
        contactEmail,
        contactPhone,
        verificationStatus: nextStatus,
        submittedAt: now,
        adminNote: existingKyc.adminNote,
      };
      if (taxNumber) {
        rDraft.taxNumber = taxNumber;
      }
      return rDraft;
    });

    scheduleCloudSyncForUser(updated.ownerId);
    res.json({ restaurant: updated, kycProfile: updated.kycProfile });
  });

  // Platform Admin KYC Verification Control
  app.patch('/api/admin/restaurants/:id/kyc', requireAdmin, async (req: AuthedRequest, res) => {
    const id = sanitizeString(req.params.id, 60);
    const statusRaw = req.body?.verificationStatus;
    const verificationStatus: KycVerificationStatus | null =
      statusRaw === 'verified' || statusRaw === 'pending' || statusRaw === 'unsubmitted'
        ? statusRaw
        : null;
    if (!verificationStatus) {
      res.status(400).json({ error: 'حالة التحقق غير صالحة.' });
      return;
    }

    const adminNote = sanitizeString(req.body?.adminNote, 200);
    const db = readDb();
    const existing = db.restaurants.find((r) => r.id === id && r.ownerId !== 'system_showcase');
    if (!existing) {
      res.status(404).json({ error: 'المطعم غير موجود.' });
      return;
    }

    const updated = await mutateDb((draft) => {
      const rDraft = draft.restaurants.find((r) => r.id === id)!;
      rDraft.kycProfile = {
        ...(rDraft.kycProfile || {}),
        verificationStatus,
        adminNote: adminNote || rDraft.kycProfile?.adminNote,
      };
      return rDraft;
    });

    await awaitCloudSyncBounded(updated.ownerId, 1800);
    res.json({ restaurant: updated, kycProfile: updated.kycProfile });
  });

  // ---------------------------------------------------------------------------
  // Universal Open POS Integration Hub (Owner Dashboard + Machine-to-Machine API)
  // ---------------------------------------------------------------------------
  interface PosAuthedRequest extends Request {
    posRestaurant?: Restaurant;
    rawBody?: string;
  }

  function resolvePosPublicOrigin(req: Request): string {
    const rawEnv = (process.env.PUBLIC_APP_URL || '').trim();
    if (rawEnv) {
      const withProto = /^https?:\/\//i.test(rawEnv) ? rawEnv : `https://${rawEnv}`;
      return withProto.replace(/^(https?:\/\/[^/]+)\1+/i, '$1').replace(/\/+$/, '');
    }
    const protoRaw = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const hostRaw = String(req.headers['x-forwarded-host'] || req.get('host') || 'menulp.online')
      .split(',')[0]
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    if (!hostRaw) return 'https://menulp.online';
    const proto =
      hostRaw.startsWith('localhost') || hostRaw.startsWith('127.0.0.1')
        ? 'http'
        : protoRaw === 'http' || protoRaw === 'https'
        ? protoRaw
        : 'https';
    return `${proto}://${hostRaw}`;
  }

  async function requirePosAuth(req: PosAuthedRequest, res: Response, next: NextFunction): Promise<void> {
    const apiKey = sanitizeString(req.header('x-pos-api-key') || req.query?.apiKey, 120);
    if (!apiKey) {
      res.status(401).json({ error: 'Missing X-POS-API-Key header.' });
      return;
    }
    const db = readDb();
    const rest = db.restaurants.find((r) => r.posConfig?.apiKey === apiKey);
    if (!rest || !rest.posConfig) {
      res.status(401).json({ error: 'Invalid POS API Key.' });
      return;
    }
    if (!rest.posConfig.posEnabled) {
      res.status(403).json({ error: 'POS integration is disabled for this restaurant.' });
      return;
    }
    const access = getRestaurantAccessState(rest);
    const posCaps = getRestaurantPosCapabilities(rest, access.isTrial, access.isExpired);
    if (!posCaps.canUsePosHub) {
      res.status(403).json({
        error: 'POS Integration Hub is exclusive to active Pro ($14.99) and Enterprise ($19.99) plans.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const secretHeader = sanitizeString(
      req.header('x-pos-secret') || req.header('x-pos-secret-key'),
      160
    );
    const sigHeader = sanitizeString(
      req.header('x-pos-signature') || req.header('x-menuplus-signature'),
      160
    );
    const tsHeader = sanitizeString(
      req.header('x-pos-timestamp') || req.header('x-menuplus-timestamp'),
      40
    );

    let authorized = false;
    if (secretHeader && timingSafeEqualStr(secretHeader, rest.posConfig.secretKey)) {
      authorized = true;
    } else if (sigHeader && tsHeader) {
      const tsNum = Number(tsHeader);
      const nowSec = Math.floor(Date.now() / 1000);
      if (Number.isFinite(tsNum) && Math.abs(nowSec - tsNum) <= 300) {
        const cleanSig = sigHeader.replace(/^sha256=/i, '').trim().toLowerCase();
        const rawPayload = req.rawBody ?? (req.body ? JSON.stringify(req.body) : '');
        const expectedSig = computePosSignature(rest.posConfig.secretKey, tsHeader, rawPayload).toLowerCase();
        if (timingSafeEqualStr(cleanSig, expectedSig)) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      res.status(401).json({ error: 'Invalid POS secret or HMAC signature.' });
      return;
    }

    if (req.params?.restaurantId && req.params.restaurantId !== rest.id) {
      res.status(403).json({ error: 'API Key does not belong to requested restaurantId.' });
      return;
    }

    req.posRestaurant = rest;
    next();
  }

  app.get('/api/pos/overview', requireAuth, async (req: AuthedRequest, res) => {
    const requestedRestId = sanitizeString(req.query?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === requestedRestId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بالوصول لإعدادات ربط POS لهذا المطعم.' });
      return;
    }

    let posConfig = rest.posConfig;
    if (!posConfig) {
      posConfig = createDefaultPosConfig(rest.id);
      await mutateDb((draft) => {
        const target = draft.restaurants.find((r) => r.id === rest.id);
        if (target && !target.posConfig) {
          target.posConfig = posConfig;
        }
      });
    }

    const access = getRestaurantAccessState(rest);
    const capabilities = getRestaurantPosCapabilities(rest, access.isTrial, access.isExpired);
    const isRestOwner = rest.ownerId === req.auth!.sub;
    const origin = resolvePosPublicOrigin(req);
    const logs = (readDb().posLogs || [])
      .filter((lg) => lg.restaurantId === rest.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100);

    res.json({
      posConfig: {
        ...posConfig,
        apiKey: capabilities.canUsePosHub ? posConfig.apiKey : '••••••••',
        secretKey: capabilities.canUsePosHub && isRestOwner ? posConfig.secretKey : '••••••••••••••••',
      },
      inboundWebhookUrl: `${origin}/api/pos/inbound/${rest.id}`,
      baseApiUrl: `${origin}/api/pos/v1`,
      capabilities,
      logs: capabilities.canUsePosHub ? logs : [],
    });
  });

  app.patch('/api/pos/config', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل إعدادات ربط POS.' });
      return;
    }

    const access = getRestaurantAccessState(rest);
    const caps = getRestaurantPosCapabilities(rest, access.isTrial, access.isExpired);
    if (!caps.canUsePosHub) {
      res.status(403).json({
        error: 'ربط أنظمة الكاشير (POS) متاح حصرياً عند الاشتراك في الباقة الاحترافية ($14.99) أو باقة الأعمال ($19.99).',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const modeRaw = req.body?.mode;
    const nextMode: PosConnectionMode | undefined =
      modeRaw === 'webhook_api' || modeRaw === 'local_bridge' || modeRaw === 'file_sync'
        ? modeRaw
        : undefined;
    if (nextMode === 'webhook_api' && !caps.canUseWebhookApi) {
      res.status(403).json({
        error: 'الربط المباشر عبر API / Webhook متاح بدءاً من الباقة الاحترافية ($14.99).',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    let cleanWebhookUrl: string | undefined;
    if (req.body?.webhookUrl !== undefined) {
      const rawUrl = String(req.body.webhookUrl || '').trim();
      if (rawUrl === '') {
        cleanWebhookUrl = '';
      } else if (!isSafeExternalPosWebhookUrl(rawUrl)) {
        res.status(400).json({
          error: 'رابط Webhook الخارجي غير صالح أو غير مسموح به أمنياً (يجب استخدام رابط خارجي عام يبدأ بـ https:// أو http:// دون عناوين داخلية/محلية).',
        });
        return;
      } else {
        cleanWebhookUrl = rawUrl;
      }
    }

    const updatedPos = await mutateDb((draft) => {
      const target = draft.restaurants.find((r) => r.id === rest.id)!;
      const cur: PosConfig = target.posConfig || createDefaultPosConfig(rest.id);
      const rawToggles = (req.body?.syncToggles || {}) as Partial<PosSyncToggles>;
      const nextConfig: PosConfig = {
        ...cur,
        posEnabled: typeof req.body?.posEnabled === 'boolean' ? req.body.posEnabled : cur.posEnabled,
        mode: nextMode || cur.mode,
        webhookUrl: cleanWebhookUrl !== undefined ? cleanWebhookUrl : cur.webhookUrl || '',
        syncToggles: {
          syncMenu: typeof rawToggles.syncMenu === 'boolean' ? rawToggles.syncMenu : cur.syncToggles.syncMenu,
          syncNewOrders:
            typeof rawToggles.syncNewOrders === 'boolean'
              ? rawToggles.syncNewOrders
              : cur.syncToggles.syncNewOrders,
          syncOrderStatusAndCancel:
            typeof rawToggles.syncOrderStatusAndCancel === 'boolean'
              ? rawToggles.syncOrderStatusAndCancel
              : cur.syncToggles.syncOrderStatusAndCancel,
          syncInvoicesAndPayments:
            typeof rawToggles.syncInvoicesAndPayments === 'boolean'
              ? rawToggles.syncInvoicesAndPayments
              : cur.syncToggles.syncInvoicesAndPayments,
        },
        updatedAt: new Date().toISOString(),
      };
      target.posConfig = nextConfig;
      return nextConfig;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ posConfig: updatedPos });
  });

  app.post('/api/pos/keys/regenerate', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find((r) => r.id === restaurantId && r.ownerId === req.auth!.sub);
    if (!rest) {
      res.status(403).json({ error: 'إعادة توليد مفاتيح ربط POS متاحة لمالك المطعم الأصلي فقط.' });
      return;
    }
    const regenAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, regenAccess.isTrial, regenAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'توليد مفاتيح ربط أنظمة POS متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const updatedPos = await mutateDb((draft) => {
      const target = draft.restaurants.find((r) => r.id === rest.id)!;
      const fresh = createDefaultPosConfig(rest.id);
      const cur = target.posConfig || fresh;
      target.posConfig = {
        ...cur,
        apiKey: fresh.apiKey,
        secretKey: fresh.secretKey,
        updatedAt: new Date().toISOString(),
      };
      return target.posConfig;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ posConfig: updatedPos });
  });

  app.post('/api/pos/test-webhook', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك باختبار اتصال POS.' });
      return;
    }
    const testAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, testAccess.isTrial, testAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'ربط أنظمة الكاشير POS متاح للباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }
    const pos = rest.posConfig || createDefaultPosConfig(rest.id);
    const overrideUrl =
      req.body?.webhookUrl !== undefined ? String(req.body.webhookUrl || '').trim() : pos.webhookUrl || '';
    if (!isSafeExternalPosWebhookUrl(overrideUrl)) {
      res.status(400).json({ error: 'يرجى إدخال رابط Webhook خارجي صحيح وصالح قبل الاختبار.' });
      return;
    }

    const testPayload = JSON.stringify({
      event: 'test.ping',
      timestamp: new Date().toISOString(),
      restaurantId: rest.id,
      restaurantName: rest.nameEn || rest.name,
      message: 'Menu Plus Universal POS Integration Hub Ping',
    });

    const log = await sendSignedPosWebhook({
      rest,
      pos: { ...pos, webhookUrl: overrideUrl },
      eventType: 'test.ping',
      payloadStr: testPayload,
      refId: rest.id,
      refNumber: 'PING',
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ log, ok: log.status === 'success' });
  });

  app.post('/api/pos/menu/push', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بمزامنة المنيو مع الـ POS.' });
      return;
    }
    const pushAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, pushAccess.isTrial, pushAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'مزامنة أنظمة POS متاحة في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const items = db.menuItems.filter((i) => i.restaurantId === rest.id);
    const pos = rest.posConfig || createDefaultPosConfig(rest.id);
    if (!pos.posEnabled) {
      res.status(400).json({ error: 'يرجى تفعيل ربط أنظمة POS أولاً قبل إرسال المنيو.' });
      return;
    }
    const log = await dispatchPosWebhookForMenuSync(rest.id, items);
    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ log, count: items.length });
  });

  app.post('/api/pos/logs/:logId/retry', requireAuth, async (req: AuthedRequest, res) => {
    const logId = sanitizeString(req.params.logId, 60);
    const db = readDb();
    const log = (db.posLogs || []).find((lg) => lg.id === logId);
    if (!log) {
      res.status(404).json({ error: 'سجل المزامنة غير موجود.' });
      return;
    }
    const rest = db.restaurants.find(
      (r) => r.id === log.restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بإعادة محاولة هذا السجل.' });
      return;
    }
    const retryAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, retryAccess.isTrial, retryAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'ربط أنظمة POS متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }
    const pos = rest.posConfig || createDefaultPosConfig(rest.id);
    if (log.direction !== 'outbound') {
      res.status(400).json({ error: 'إعادة الإرسال متاحة لأحداث الإرسال الصادرة (Outbound) فقط.' });
      return;
    }
    if (pos.mode === 'local_bridge') {
      const updatedLog = await mutateDb((draft) => {
        const target = (draft.posLogs || []).find((lg) => lg.id === logId)!;
        target.status = 'pending';
        target.attempts = (target.attempts || 1) + 1;
        target.lastAttemptAt = new Date().toISOString();
        target.errorMessage = undefined;
        return target;
      });
      res.json({ log: updatedLog, ok: true });
      return;
    }
    const updatedLog = await sendSignedPosWebhook({
      rest,
      pos,
      eventType: log.eventType,
      payloadStr: log.payloadSnapshot || JSON.stringify({ event: log.eventType, restaurantId: rest.id }),
      refId: log.refId,
      refNumber: log.refNumber,
      existingLogId: log.id,
    });
    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ log: updatedLog, ok: updatedLog.status === 'success' });
  });

  app.get('/api/pos/bridge-script', requireAuth, (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.query?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بتنزيل أداة الربط المحلي.' });
      return;
    }
    const bridgeAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, bridgeAccess.isTrial, bridgeAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'تنزيل أداة الجسر المحلي POS متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }
    const pos = rest.posConfig || createDefaultPosConfig(rest.id);
    const script = buildWindowsPosBridgeScript({
      serverUrl: resolvePosPublicOrigin(req),
      restaurantId: rest.id,
      apiKey: pos.apiKey,
      secretKey: pos.secretKey,
      restaurantName: rest.nameEn || rest.name,
    });
    res.setHeader('Content-Type', 'application/octet-stream; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="MenuPlus-POS-Bridge-${rest.slug || rest.id}.bat"`
    );
    res.send(script.replace(/\r?\n/g, '\r\n'));
  });

  app.get('/api/pos/export', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.query?.restaurantId, 60);
    const dataType = sanitizeString(req.query?.type, 32) || 'orders';
    const format = sanitizeString(req.query?.format, 16) === 'csv' ? 'csv' : 'json';
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك بتصدير بيانات هذا المطعم.' });
      return;
    }
    const expAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, expAccess.isTrial, expAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'تصدير بيانات POS متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const categories = db.categories.filter((c) => c.restaurantId === rest.id);
    const items = db.menuItems.filter((i) => i.restaurantId === rest.id);
    const orders = db.orders
      .filter((o) => o.restaurantId === rest.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    let payloadText = '';
    let contentType = 'application/json; charset=utf-8';
    let ext = 'json';
    let eventType: PosConfig['mode'] extends never ? never : 'menu.sync' | 'invoice.issued' | 'order.cancelled' | 'order.status' = 'order.status';

    if (dataType === 'menu') {
      eventType = 'menu.sync';
      if (format === 'csv') {
        payloadText = buildMenuCsv(items, categories);
        contentType = 'text/csv; charset=utf-8';
        ext = 'csv';
      } else {
        payloadText = JSON.stringify({ restaurantId: rest.id, categories, items }, null, 2);
      }
    } else if (dataType === 'invoices') {
      eventType = 'invoice.issued';
      const invoices = orders.map((o) => buildPosInvoiceRecord(rest, o));
      if (format === 'csv') {
        payloadText = buildOrdersCsv(rest, orders);
        contentType = 'text/csv; charset=utf-8';
        ext = 'csv';
      } else {
        payloadText = JSON.stringify({ restaurantId: rest.id, invoices }, null, 2);
      }
    } else if (dataType === 'cancellations') {
      eventType = 'order.cancelled';
      const cancelled = orders.filter((o) => o.status === 'cancelled');
      if (format === 'csv') {
        payloadText = buildOrdersCsv(rest, cancelled);
        contentType = 'text/csv; charset=utf-8';
        ext = 'csv';
      } else {
        payloadText = JSON.stringify({ restaurantId: rest.id, orders: cancelled }, null, 2);
      }
    } else {
      eventType = 'order.status';
      if (format === 'csv') {
        payloadText = buildOrdersCsv(rest, orders);
        contentType = 'text/csv; charset=utf-8';
        ext = 'csv';
      } else {
        payloadText = JSON.stringify({ restaurantId: rest.id, orders }, null, 2);
      }
    }

    await mutateDb((draft) => {
      recordInboundOrFilePosLog(draft, {
        restaurantId: rest.id,
        eventType,
        direction: 'export',
        refId: rest.id,
        refNumber: `${dataType.toUpperCase()}-${format.toUpperCase()}`,
        status: 'success',
      });
    });

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="menuplus-${rest.slug || rest.id}-${dataType}.${ext}"`
    );
    res.send(payloadText);
  });

  app.post('/api/pos/import', requireAuth, async (req: AuthedRequest, res) => {
    const restaurantId = sanitizeString(req.body?.restaurantId, 60);
    const db = readDb();
    const rest = db.restaurants.find(
      (r) => r.id === restaurantId && canManageRestaurant(db, r, req.auth!.sub)
    );
    if (!rest || !hasRestaurantPermission(db, rest, req.auth!.sub, 'manageSettings')) {
      res.status(403).json({ error: 'غير مصرح لك باستيراد بيانات الـ POS.' });
      return;
    }
    const impAccess = getRestaurantAccessState(rest);
    if (!getRestaurantPosCapabilities(rest, impAccess.isTrial, impAccess.isExpired).canUsePosHub) {
      res.status(403).json({
        error: 'استيراد بيانات POS متاح في الباقة الاحترافية ($14.99) وباقة الأعمال ($19.99) فقط.',
        upgradeRequired: true,
        recommendedPlan: 'pro',
      });
      return;
    }

    const importType = sanitizeString(req.body?.type, 24) || 'menu';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';

    const parsedRecords: Array<Record<string, string | number | boolean>> = [...rawItems];
    if (csvText.trim()) {
      const rows = parseCsvRows(csvText);
      if (rows.length >= 2) {
        const headers = rows[0].map((h) => h.trim().toLowerCase());
        for (let i = 1; i < rows.length; i++) {
          const rec: Record<string, string> = {};
          rows[i].forEach((cell, idx) => {
            if (headers[idx]) rec[headers[idx]] = cell;
          });
          parsedRecords.push(rec);
        }
      }
    }

    if (parsedRecords.length === 0) {
      res.status(400).json({ error: 'لا توجد سجلات صالحة للاستيراد. تأكد من تنسيق JSON أو CSV.' });
      return;
    }

    const now = new Date().toISOString();
    const result = await mutateDb((draft) => {
      let updatedCount = 0;
      let skippedLocked = 0;
      if (importType === 'orders') {
        for (const rec of parsedRecords) {
          const oKey = String(rec.orderId || rec.orderid || rec.orderNumber || rec.ordernumber || '').trim();
          const nextSt = normalizePosOrderStatus(rec.status);
          if (!oKey || !nextSt) continue;
          const ord = draft.orders.find(
            (o) => o.restaurantId === rest.id && (o.id === oKey || o.orderNumber === oKey)
          );
          if (!ord) continue;
          if (ord.status === 'cancelled' || ord.status === 'completed') {
            skippedLocked += 1;
            continue;
          }
          ord.status = nextSt;
          if (nextSt === 'completed' && !ord.completedAt) ord.completedAt = now;
          if (nextSt === 'cancelled' && !ord.cancelledAt) {
            ord.cancelledAt = now;
            ord.cancelledByRole = 'pos_cashier';
            ord.cancelledByName = 'POS Import';
          }
          updatedCount += 1;
        }
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'order.status',
          direction: 'import',
          refNumber: `${updatedCount} ORDERS`,
          status: 'success',
        });
      } else {
        for (const rec of parsedRecords) {
          const itemKey = String(
            rec.itemId || rec.itemid || rec.posExternalId || rec.posexternalid || rec.nameEn || rec.nameen || rec.name || ''
          ).trim();
          if (!itemKey) continue;
          const item = draft.menuItems.find(
            (it) =>
              it.restaurantId === rest.id &&
              (it.id === itemKey ||
                it.posExternalId === itemKey ||
                it.name.toLowerCase() === itemKey.toLowerCase() ||
                it.nameEn.toLowerCase() === itemKey.toLowerCase())
          );
          if (!item) continue;
          const incomingPrice = Number(rec.price);
          if (Number.isFinite(incomingPrice) && incomingPrice > 0 && incomingPrice <= 100000) {
            item.price = Number(incomingPrice.toFixed(2));
          }
          if (rec.discountPercent !== undefined || rec.discountpercent !== undefined) {
            const dRaw = Number(rec.discountPercent ?? rec.discountpercent);
            if (Number.isFinite(dRaw) && dRaw >= 0 && dRaw <= 95) {
              item.discountPercent = Math.round(dRaw);
            }
          }
          item.discountedPrice = Number((item.price * (1 - item.discountPercent / 100)).toFixed(2));
          const availRaw = rec.available;
          if (availRaw !== undefined && availRaw !== '') {
            const avStr = String(availRaw).trim().toLowerCase();
            if (avStr === 'false' || avStr === '0' || avStr === 'no' || avStr === 'out_of_stock') {
              item.available = false;
            } else if (avStr === 'true' || avStr === '1' || avStr === 'yes' || avStr === 'in_stock') {
              item.available = true;
            }
          }
          if (rec.posExternalId || rec.posexternalid) {
            item.posExternalId = sanitizeString(rec.posExternalId || rec.posexternalid, 60);
          }
          item.posUpdatedAt = now;
          updatedCount += 1;
        }
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'menu.sync',
          direction: 'import',
          refNumber: `${updatedCount} ITEMS`,
          status: 'success',
        });
      }
      return { updatedCount, skippedLocked };
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ ok: true, ...result });
  });

  // Machine-to-Machine POS API v1 (Strictly Tenant-Scoped via X-POS-API-Key + Secret/HMAC)
  app.get('/api/pos/v1/menu', requirePosAuth, (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const db = readDb();
    res.json({
      restaurantId: rest.id,
      categories: db.categories.filter((c) => c.restaurantId === rest.id),
      items: db.menuItems.filter((i) => i.restaurantId === rest.id),
    });
  });

  app.post('/api/pos/v1/menu/sync', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const updates = Array.isArray(req.body?.items) ? req.body.items : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'Expected non-empty items array.' });
      return;
    }

    const now = new Date().toISOString();
    const updatedItems = await mutateDb((draft) => {
      let count = 0;
      for (const u of updates.slice(0, 250)) {
        if (!u || typeof u !== 'object') continue;
        const itemId = sanitizeString(u.itemId || u.id, 60);
        const extId = sanitizeString(u.posExternalId || u.externalId, 60);
        const item = draft.menuItems.find(
          (i) =>
            i.restaurantId === rest.id &&
            ((itemId && i.id === itemId) || (extId && i.posExternalId === extId))
        );
        if (!item) continue;
        if (u.updatedAt && item.posUpdatedAt) {
          const incMs = new Date(String(u.updatedAt)).getTime();
          const curMs = new Date(item.posUpdatedAt).getTime();
          if (Number.isFinite(incMs) && Number.isFinite(curMs) && incMs < curMs) {
            continue;
          }
        }
        if (typeof u.price === 'number' && Number.isFinite(u.price) && u.price > 0 && u.price <= 100000) {
          item.price = Number(u.price.toFixed(2));
        }
        if (typeof u.discountPercent === 'number' && Number.isFinite(u.discountPercent)) {
          item.discountPercent = Math.min(95, Math.max(0, Math.round(u.discountPercent)));
        }
        item.discountedPrice = Number((item.price * (1 - item.discountPercent / 100)).toFixed(2));
        if (typeof u.available === 'boolean') {
          item.available = u.available;
        }
        if (extId) item.posExternalId = extId;
        item.posUpdatedAt = now;
        count += 1;
      }
      recordInboundOrFilePosLog(draft, {
        restaurantId: rest.id,
        eventType: 'menu.sync',
        direction: 'inbound',
        refNumber: `${count} ITEMS`,
        status: 'success',
      });
      return count;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    res.json({ ok: true, updatedCount: updatedItems });
  });

  async function createOrderFromInboundPos(params: {
    restaurant: Restaurant;
    rawPayload: Record<string, unknown>;
  }): Promise<{ ok: boolean; statusCode: number; error?: string; order?: CustomerOrder; duplicate?: boolean }> {
    const rest = params.restaurant;
    const root = params.rawPayload || {};
    const ordData =
      root.order && typeof root.order === 'object' ? (root.order as Record<string, unknown>) : root;

    const posExternalOrderId = sanitizeString(
      ordData.posExternalOrderId || ordData.externalOrderId || ordData.externalId || ordData.id,
      80
    );

    const db = readDb();
    if (posExternalOrderId) {
      const existingDup = db.orders.find(
        (o) => o.restaurantId === rest.id && o.posExternalOrderId === posExternalOrderId
      );
      if (existingDup) {
        return { ok: true, statusCode: 200, order: existingDup, duplicate: true };
      }
    }

    const rawItems = Array.isArray(ordData.items) ? ordData.items : [];
    if (rawItems.length === 0 || rawItems.length > 80) {
      return { ok: false, statusCode: 400, error: 'Order items array is required (1..80 items).' };
    }

    const fulfillmentRaw = sanitizeString(ordData.fulfillmentType || ordData.orderType, 24).toLowerCase();
    const tableNumber = sanitizeString(ordData.tableNumber || ordData.table, 20);
    const fulfillmentType: FulfillmentType =
      fulfillmentRaw === 'delivery'
        ? 'delivery'
        : fulfillmentRaw === 'pickup' || fulfillmentRaw === 'takeaway'
        ? 'pickup'
        : fulfillmentRaw === 'dine_in' || fulfillmentRaw === 'dinein' || fulfillmentRaw === 'table'
        ? 'dine_in'
        : tableNumber
        ? 'dine_in'
        : 'pickup';

    const customerObj =
      ordData.customer && typeof ordData.customer === 'object'
        ? (ordData.customer as Record<string, unknown>)
        : {};
    const customerName =
      sanitizeString(ordData.customerName || customerObj.name, 80) || 'عميل الكاشير (POS)';
    const customerPhone =
      sanitizeString(ordData.customerPhone || customerObj.phone, 32) || '0000000000';
    const deliveryObj =
      ordData.delivery && typeof ordData.delivery === 'object'
        ? (ordData.delivery as Record<string, unknown>)
        : {};
    const deliveryLocation = sanitizeString(
      ordData.deliveryLocation || deliveryObj.location || ordData.address,
      240
    );
    const buildingName = sanitizeString(ordData.buildingName || deliveryObj.buildingName, 140);
    const deliveryNotes = sanitizeString(
      ordData.notes || ordData.deliveryNotes || deliveryObj.notes,
      240
    );
    const payMethodRaw = sanitizeString(
      ordData.paymentMethod || (ordData.payment as Record<string, unknown> | undefined)?.method,
      24
    ).toLowerCase();
    const paymentMethod = payMethodRaw === 'card' || payMethodRaw === 'card_pos' ? 'card_pos' : 'cash';

    const statusNorm = normalizePosOrderStatus(ordData.status) || 'accepted';
    const restItems = db.menuItems.filter((i) => i.restaurantId === rest.id);
    const restCats = db.categories.filter((c) => c.restaurantId === rest.id);

    function parseInboundOrderItems(
      rest: Restaurant,
      rawItems: unknown[],
      restItems: MenuItem[],
      restCats: MenuCategory[]
    ): { snapshots: OrderItemSnapshot[]; subtotal: number; totalDiscount: number } {
      const snapshots: OrderItemSnapshot[] = [];
      let subtotal = 0;
      let totalDiscount = 0;

      for (const rawEntry of rawItems) {
        if (!rawEntry || typeof rawEntry !== 'object') continue;
        const entry = rawEntry as Record<string, unknown>;
        const qty = Math.max(1, Math.min(99, Math.floor(Number(entry.quantity || entry.qty || 1))));
        const itemId = sanitizeString(entry.itemId || entry.id, 60);
        const extId = sanitizeString(entry.posExternalId || entry.externalId, 60);
        const entryName = sanitizeString(entry.name || entry.title, 90);
        const entryNameEn = sanitizeString(entry.nameEn, 90);
        const itemNotes = sanitizeString(entry.notes || entry.note || entry.modifiers, 160);

        const matched = restItems.find(
          (mi) =>
            (itemId && mi.id === itemId) ||
            (extId && mi.posExternalId === extId) ||
            (entryName &&
              (mi.name.toLowerCase() === entryName.toLowerCase() ||
                mi.nameEn.toLowerCase() === entryName.toLowerCase()))
        );

        if (matched) {
          const cat = restCats.find((c) => c.id === matched.categoryId);
          const explicitPrice = Number(entry.unitPrice ?? entry.price);
          const unitPrice =
            Number.isFinite(explicitPrice) && explicitPrice >= 0 && explicitPrice <= 100000
              ? Number(explicitPrice.toFixed(2))
              : matched.price;
          const discPct =
            entry.discountPercent !== undefined && Number.isFinite(Number(entry.discountPercent))
              ? Math.min(95, Math.max(0, Math.round(Number(entry.discountPercent))))
              : Number.isFinite(explicitPrice) && explicitPrice >= 0
              ? 0
              : matched.discountPercent;
          const finalUnitPrice = Number((unitPrice * (1 - discPct / 100)).toFixed(2));
          const lineOriginal = Number((unitPrice * qty).toFixed(2));
          const lineFinal = Number((finalUnitPrice * qty).toFixed(2));
          subtotal += lineOriginal;
          totalDiscount += Number((lineOriginal - lineFinal).toFixed(2));

          snapshots.push({
            itemId: matched.id,
            categoryId: matched.categoryId,
            kitchenDepartmentId: matched.kitchenDepartmentId || cat?.kitchenDepartmentId || undefined,
            name: entryName || matched.name,
            nameEn: entryNameEn || matched.nameEn,
            quantity: qty,
            unitPrice,
            discountPercent: discPct,
            finalUnitPrice,
            lineTotal: lineFinal,
            notes: itemNotes || undefined,
          });
        } else if (entryName) {
          const unitPriceRaw = Number(entry.unitPrice ?? entry.price);
          const unitPrice =
            Number.isFinite(unitPriceRaw) && unitPriceRaw >= 0 && unitPriceRaw <= 100000
              ? Number(unitPriceRaw.toFixed(2))
              : 0;
          const lineFinal = Number((unitPrice * qty).toFixed(2));
          subtotal += lineFinal;
          const rawCatId = sanitizeString(entry.categoryId, 60);
          const matchedCat = rawCatId ? restCats.find((c) => c.id === rawCatId) : undefined;
          const rawDeptId = sanitizeString(entry.kitchenDepartmentId, 60);
          const validDeptId =
            rawDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawDeptId)
              ? rawDeptId
              : matchedCat?.kitchenDepartmentId;
          snapshots.push({
            itemId: itemId || `pos_custom_${crypto.randomUUID().slice(0, 6)}`,
            categoryId: matchedCat?.id,
            kitchenDepartmentId: validDeptId || undefined,
            name: entryName,
            nameEn: entryNameEn || entryName,
            quantity: qty,
            unitPrice,
            discountPercent: 0,
            finalUnitPrice: unitPrice,
            lineTotal: lineFinal,
            notes: itemNotes || undefined,
          });
        }
      }
      return { snapshots, subtotal, totalDiscount };
    }

    const parsedOrderItems = parseInboundOrderItems(rest, rawItems, restItems, restCats);
    const snapshots = parsedOrderItems.snapshots;
    let subtotal = parsedOrderItems.subtotal;
    let totalDiscount = parsedOrderItems.totalDiscount;

    if (snapshots.length === 0) {
      return { ok: false, statusCode: 400, error: 'No valid order items provided.' };
    }

    const explicitSubtotal = Number(ordData.subtotal);
    if (ordData.subtotal !== undefined && Number.isFinite(explicitSubtotal) && explicitSubtotal >= 0 && explicitSubtotal <= 1000000) {
      subtotal = Number(explicitSubtotal.toFixed(2));
    }
    const explicitDiscount = Number(ordData.totalDiscount ?? ordData.discount);
    if (
      (ordData.totalDiscount !== undefined || ordData.discount !== undefined) &&
      Number.isFinite(explicitDiscount) &&
      explicitDiscount >= 0 &&
      explicitDiscount <= 1000000
    ) {
      totalDiscount = Number(explicitDiscount.toFixed(2));
    }

    const delivFeeRaw = Number(ordData.deliveryFee);
    const deliveryFee =
      fulfillmentType === 'delivery' && Number.isFinite(delivFeeRaw) && delivFeeRaw >= 0 && delivFeeRaw <= 1000
        ? Number(delivFeeRaw.toFixed(2))
        : 0;
    let grandTotal = Number(Math.max(0, subtotal - totalDiscount + deliveryFee).toFixed(2));
    const explicitGrandTotal = Number(ordData.grandTotal ?? ordData.total);
    if (
      (ordData.grandTotal !== undefined || ordData.total !== undefined) &&
      Number.isFinite(explicitGrandTotal) &&
      explicitGrandTotal >= 0 &&
      explicitGrandTotal <= 1000000
    ) {
      grandTotal = Number(explicitGrandTotal.toFixed(2));
    }
    const now = new Date().toISOString();

    const createdOrder = await mutateDb((draft) => {
      const restDraft = draft.restaurants.find((r) => r.id === rest.id)!;
      const orderNumber = allocateRestaurantOrderNumber(draft.orders, restDraft);
      const invoiceNumber = generateInvoiceNumber(restDraft, { orderNumber } as CustomerOrder);

      const newOrder: CustomerOrder = {
        id: `ord_${crypto.randomUUID().slice(0, 10)}`,
        orderNumber,
        invoiceNumber,
        restaurantId: rest.id,
        fulfillmentType,
        status: statusNorm,
        customerName,
        customerPhone,
        tableNumber: fulfillmentType === 'dine_in' ? tableNumber || '01' : undefined,
        deliveryLocation: fulfillmentType === 'delivery' ? deliveryLocation || undefined : undefined,
        buildingName: fulfillmentType === 'delivery' ? buildingName || undefined : undefined,
        paymentMethod,
        deliveryNotes: deliveryNotes || undefined,
        items: snapshots,
        subtotal: Number(subtotal.toFixed(2)),
        totalDiscount: Number(totalDiscount.toFixed(2)),
        deliveryFee,
        grandTotal,
        currency: rest.currency,
        posExternalOrderId: posExternalOrderId || undefined,
        posSyncStatus: 'synced',
        acceptedAt: statusNorm !== 'pending' && statusNorm !== 'cancelled' ? now : undefined,
        completedAt: statusNorm === 'completed' ? now : undefined,
        cancelledAt: statusNorm === 'cancelled' ? now : undefined,
        updatedAt: now,
        createdAt: now,
      };

      draft.orders.push(newOrder);
      draft.notifications.push({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: rest.id,
        type: 'order',
        title: `طلب وارد من الكاشير POS #${orderNumber}`,
        message: `${customerName} — ${snapshots.length} صنف — ${rest.currency}${grandTotal.toFixed(2)}`,
        read: false,
        refId: newOrder.id,
        createdAt: now,
      });

      recordInboundOrFilePosLog(draft, {
        restaurantId: rest.id,
        eventType: 'order.created',
        direction: 'inbound',
        refId: newOrder.id,
        refNumber: newOrder.orderNumber,
        status: 'success',
        httpStatus: 201,
        payloadSnapshot: JSON.stringify({
          summary: `#${newOrder.orderNumber} | ${customerName} | ${rest.currency}${grandTotal.toFixed(2)} | ${snapshots.length} items`,
          posExternalOrderId,
          itemsCount: snapshots.length,
          grandTotal,
          notes: deliveryNotes || undefined,
        }),
      });

      if (ordData.skipAutoPrint !== true) {
        queueAutoPrintJobsForOrder(draft, restDraft, newOrder, 'on_create');
        queueKitchenDepartmentPrintJobs(draft, restDraft, newOrder, {
          mode: 'auto',
          event: 'on_create',
        });
      }

      return newOrder;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    return { ok: true, statusCode: 201, order: createdOrder };
  }

  async function updateOrderFromInboundPos(params: {
    restaurant: Restaurant;
    rawPayload: Record<string, unknown>;
    orderLookupOverride?: string;
  }): Promise<{ ok: boolean; statusCode: number; error?: string; order?: CustomerOrder }> {
    const rest = params.restaurant;
    const root = params.rawPayload || {};
    const ordData =
      root.order && typeof root.order === 'object' ? (root.order as Record<string, unknown>) : root;

    const lookupId = sanitizeString(
      params.orderLookupOverride ||
        ordData.orderId ||
        ordData.id ||
        ordData.orderNumber ||
        root.orderId ||
        root.orderNumber,
      60
    );
    const extId = sanitizeString(
      ordData.posExternalOrderId ||
        ordData.externalOrderId ||
        ordData.externalId ||
        root.posExternalOrderId ||
        root.externalOrderId,
      80
    );

    if (!lookupId && !extId) {
      return { ok: false, statusCode: 400, error: 'Missing orderId, orderNumber, or posExternalOrderId.' };
    }

    const db = readDb();
    const existing = db.orders.find(
      (o) =>
        o.restaurantId === rest.id &&
        ((lookupId && (o.id === lookupId || o.orderNumber === lookupId)) ||
          (extId && o.posExternalOrderId === extId))
    );
    if (!existing) {
      return { ok: false, statusCode: 404, error: 'Order not found for this restaurant.' };
    }
    if (existing.status === 'cancelled') {
      return { ok: false, statusCode: 409, error: 'Order is already cancelled and locked.' };
    }
    if (existing.status === 'completed') {
      return { ok: false, statusCode: 409, error: 'Order is already completed and locked.' };
    }

    const rawItems = Array.isArray(ordData.items) ? ordData.items : null;
    let nextSnapshots: OrderItemSnapshot[] | null = null;
    let computedSubtotal = existing.subtotal;
    let computedDiscount = existing.totalDiscount;

    if (rawItems) {
      const restItems = db.menuItems.filter((i) => i.restaurantId === rest.id);
      const restCats = db.categories.filter((c) => c.restaurantId === rest.id);
      const builtSnapshots: OrderItemSnapshot[] = [];
      let sub = 0;
      let disc = 0;

      for (const rawEntry of rawItems.slice(0, 80)) {
        if (!rawEntry || typeof rawEntry !== 'object') continue;
        const entry = rawEntry as Record<string, unknown>;
        const qty = Math.max(1, Math.min(99, Math.floor(Number(entry.quantity || entry.qty || 1))));
        const itemId = sanitizeString(entry.itemId || entry.id, 60);
        const itemExtId = sanitizeString(entry.posExternalId || entry.externalId, 60);
        const entryName = sanitizeString(entry.name || entry.title, 90);
        const entryNameEn = sanitizeString(entry.nameEn, 90);
        const itemNotes = sanitizeString(entry.notes || entry.note || entry.modifiers, 160);

        const matched = restItems.find(
          (mi) =>
            (itemId && mi.id === itemId) ||
            (itemExtId && mi.posExternalId === itemExtId) ||
            (entryName &&
              (mi.name.toLowerCase() === entryName.toLowerCase() ||
                mi.nameEn.toLowerCase() === entryName.toLowerCase()))
        );

        if (matched) {
          const cat = restCats.find((c) => c.id === matched.categoryId);
          const explicitPrice = Number(entry.unitPrice ?? entry.price);
          const unitPrice =
            Number.isFinite(explicitPrice) && explicitPrice >= 0 && explicitPrice <= 100000
              ? Number(explicitPrice.toFixed(2))
              : matched.price;
          const discPct =
            entry.discountPercent !== undefined && Number.isFinite(Number(entry.discountPercent))
              ? Math.min(95, Math.max(0, Math.round(Number(entry.discountPercent))))
              : Number.isFinite(explicitPrice) && explicitPrice >= 0
              ? 0
              : matched.discountPercent;
          const finalUnitPrice = Number((unitPrice * (1 - discPct / 100)).toFixed(2));
          const lineOriginal = Number((unitPrice * qty).toFixed(2));
          const lineFinal = Number((finalUnitPrice * qty).toFixed(2));
          sub += lineOriginal;
          disc += Number((lineOriginal - lineFinal).toFixed(2));
          builtSnapshots.push({
            itemId: matched.id,
            categoryId: matched.categoryId,
            kitchenDepartmentId: matched.kitchenDepartmentId || cat?.kitchenDepartmentId || undefined,
            name: entryName || matched.name,
            nameEn: entryNameEn || matched.nameEn,
            quantity: qty,
            unitPrice,
            discountPercent: discPct,
            finalUnitPrice,
            lineTotal: lineFinal,
            notes: itemNotes || undefined,
          });
        } else if (entryName) {
          const unitPriceRaw = Number(entry.unitPrice ?? entry.price);
          const unitPrice =
            Number.isFinite(unitPriceRaw) && unitPriceRaw >= 0 && unitPriceRaw <= 100000
              ? Number(unitPriceRaw.toFixed(2))
              : 0;
          const lineFinal = Number((unitPrice * qty).toFixed(2));
          sub += lineFinal;
          const rawCatId = sanitizeString(entry.categoryId, 60);
          const matchedCat = rawCatId ? restCats.find((c) => c.id === rawCatId) : undefined;
          const rawDeptId = sanitizeString(entry.kitchenDepartmentId, 60);
          const validDeptId =
            rawDeptId && (rest.kitchenDepartments || []).some((d) => d.id === rawDeptId)
              ? rawDeptId
              : matchedCat?.kitchenDepartmentId;
          builtSnapshots.push({
            itemId: itemId || `pos_custom_${crypto.randomUUID().slice(0, 6)}`,
            categoryId: matchedCat?.id,
            kitchenDepartmentId: validDeptId || undefined,
            name: entryName,
            nameEn: entryNameEn || entryName,
            quantity: qty,
            unitPrice,
            discountPercent: 0,
            finalUnitPrice: unitPrice,
            lineTotal: lineFinal,
            notes: itemNotes || undefined,
          });
        }
      }
      if (builtSnapshots.length === 0) {
        return { ok: false, statusCode: 400, error: 'Order items array cannot be empty when updating items.' };
      }
      nextSnapshots = builtSnapshots;
      computedSubtotal = Number(sub.toFixed(2));
      computedDiscount = Number(disc.toFixed(2));
    }

    const nextStatus = ordData.status !== undefined ? normalizePosOrderStatus(ordData.status) : null;
    if (ordData.status !== undefined && !nextStatus) {
      return { ok: false, statusCode: 400, error: 'Invalid order status in update payload.' };
    }

    const customerObj =
      ordData.customer && typeof ordData.customer === 'object'
        ? (ordData.customer as Record<string, unknown>)
        : {};
    const deliveryObj =
      ordData.delivery && typeof ordData.delivery === 'object'
        ? (ordData.delivery as Record<string, unknown>)
        : {};

    const now = new Date().toISOString();
    const updatedOrder = await mutateDb((draft) => {
      const ord = draft.orders.find((o) => o.id === existing.id)!;
      if (ord.status === 'cancelled' || ord.status === 'completed') return ord;

      if (!ord.invoiceNumber) ord.invoiceNumber = generateInvoiceNumber(rest, ord);
      if (extId) ord.posExternalOrderId = extId;
      ord.posSyncStatus = 'synced';
      ord.updatedAt = now;

      const fulfillmentRaw = sanitizeString(ordData.fulfillmentType || ordData.orderType, 24).toLowerCase();
      if (fulfillmentRaw === 'delivery' || fulfillmentRaw === 'pickup' || fulfillmentRaw === 'dine_in') {
        ord.fulfillmentType = fulfillmentRaw;
      }
      if (ordData.tableNumber !== undefined || ordData.table !== undefined) {
        ord.tableNumber = sanitizeString(ordData.tableNumber || ordData.table, 20) || undefined;
      }
      if (ordData.customerName !== undefined || customerObj.name !== undefined) {
        const cn = sanitizeString(ordData.customerName || customerObj.name, 80);
        if (cn) ord.customerName = cn;
      }
      if (ordData.customerPhone !== undefined || customerObj.phone !== undefined) {
        const cp = sanitizeString(ordData.customerPhone || customerObj.phone, 32);
        if (cp) ord.customerPhone = cp;
      }
      if (ordData.notes !== undefined || ordData.deliveryNotes !== undefined || deliveryObj.notes !== undefined) {
        ord.deliveryNotes =
          sanitizeString(ordData.notes ?? ordData.deliveryNotes ?? deliveryObj.notes, 240) || undefined;
      }
      if (ordData.deliveryLocation !== undefined || deliveryObj.location !== undefined || ordData.address !== undefined) {
        ord.deliveryLocation =
          sanitizeString(ordData.deliveryLocation ?? deliveryObj.location ?? ordData.address, 240) || undefined;
      }
      if (ordData.buildingName !== undefined || deliveryObj.buildingName !== undefined) {
        ord.buildingName = sanitizeString(ordData.buildingName ?? deliveryObj.buildingName, 140) || undefined;
      }
      if (ordData.paymentMethod !== undefined || (ordData.payment as Record<string, unknown> | undefined)?.method !== undefined) {
        const pm = sanitizeString(
          ordData.paymentMethod || (ordData.payment as Record<string, unknown> | undefined)?.method,
          24
        ).toLowerCase();
        ord.paymentMethod = pm === 'card' || pm === 'card_pos' ? 'card_pos' : 'cash';
      }

      if (nextSnapshots) {
        ord.items = nextSnapshots;
        ord.subtotal = computedSubtotal;
        ord.totalDiscount = computedDiscount;
      }
      if (ordData.subtotal !== undefined && Number.isFinite(Number(ordData.subtotal)) && Number(ordData.subtotal) >= 0) {
        ord.subtotal = Number(Number(ordData.subtotal).toFixed(2));
      }
      if (
        (ordData.totalDiscount !== undefined || ordData.discount !== undefined) &&
        Number.isFinite(Number(ordData.totalDiscount ?? ordData.discount)) &&
        Number(ordData.totalDiscount ?? ordData.discount) >= 0
      ) {
        ord.totalDiscount = Number(Number(ordData.totalDiscount ?? ordData.discount).toFixed(2));
      }
      if (ordData.deliveryFee !== undefined && Number.isFinite(Number(ordData.deliveryFee)) && Number(ordData.deliveryFee) >= 0) {
        ord.deliveryFee = Number(Number(ordData.deliveryFee).toFixed(2));
      }

      if (
        (ordData.grandTotal !== undefined || ordData.total !== undefined) &&
        Number.isFinite(Number(ordData.grandTotal ?? ordData.total)) &&
        Number(ordData.grandTotal ?? ordData.total) >= 0
      ) {
        ord.grandTotal = Number(Number(ordData.grandTotal ?? ordData.total).toFixed(2));
      } else if (nextSnapshots || ordData.subtotal !== undefined || ordData.totalDiscount !== undefined || ordData.discount !== undefined || ordData.deliveryFee !== undefined) {
        ord.grandTotal = Number(Math.max(0, ord.subtotal - ord.totalDiscount + ord.deliveryFee).toFixed(2));
      }

      if (nextStatus) {
        ord.status = nextStatus;
        if (
          (nextStatus === 'accepted' ||
            nextStatus === 'preparing' ||
            nextStatus === 'ready' ||
            nextStatus === 'out_for_delivery' ||
            nextStatus === 'completed') &&
          !ord.acceptedAt
        ) {
          ord.acceptedAt = now;
        }
        if (nextStatus === 'out_for_delivery' && !ord.outForDeliveryAt) {
          ord.outForDeliveryAt = now;
        }
        if (nextStatus === 'completed' && !ord.completedAt) {
          ord.completedAt = now;
        }
        if (nextStatus === 'cancelled') {
          ord.cancelledAt = now;
          ord.cancelledByRole = 'pos_cashier';
          ord.cancelledByName = sanitizeString(ordData.actorName || ordData.cashierName || root.actorName || root.cashierName, 60) || 'POS Cashier';
        }
      }

      draft.notifications.push({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: rest.id,
        type: 'order',
        title:
          nextStatus === 'cancelled'
            ? `إلغاء طلب من الكاشير POS #${ord.orderNumber}`
            : `تحديث تفاصيل طلب من الكاشير POS #${ord.orderNumber}`,
        message: `${ord.customerName} — ${ord.items.length} صنف — ${rest.currency}${ord.grandTotal.toFixed(2)}`,
        read: false,
        refId: ord.id,
        createdAt: now,
      });

      recordInboundOrFilePosLog(draft, {
        restaurantId: rest.id,
        eventType: nextStatus === 'cancelled' ? 'order.cancelled' : 'order.updated',
        direction: 'inbound',
        refId: ord.id,
        refNumber: ord.orderNumber,
        status: 'success',
        httpStatus: 200,
        payloadSnapshot: JSON.stringify({
          summary: `#${ord.orderNumber} (${ord.status}) | ${ord.customerName} | ${rest.currency}${ord.grandTotal.toFixed(2)} | ${ord.items.length} items`,
          posExternalOrderId: ord.posExternalOrderId,
          itemsCount: ord.items.length,
          grandTotal: ord.grandTotal,
          notes: ord.deliveryNotes || undefined,
        }),
      });

      if (ordData.reprintKitchen === true) {
        const restDraft = draft.restaurants.find((r) => r.id === rest.id)!;
        queueKitchenDepartmentPrintJobs(draft, restDraft, ord, {
          mode: 'reprint',
        });
      }

      return ord;
    });

    scheduleCloudSyncForUser(rest.ownerId);
    return { ok: true, statusCode: 200, order: updatedOrder };
  }

  app.get('/api/pos/v1/orders', requirePosAuth, (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const db = readDb();
    const statusFilter = normalizePosOrderStatus(req.query?.status);
    const orders = db.orders
      .filter((o) => o.restaurantId === rest.id && (!statusFilter || o.status === statusFilter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 150);
    res.json({ restaurantId: rest.id, orders });
  });

  app.get('/api/pos/v1/orders/:orderId', requirePosAuth, (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const lookupId = sanitizeString(req.params.orderId, 60);
    const db = readDb();
    const order = db.orders.find(
      (o) =>
        o.restaurantId === rest.id &&
        (o.id === lookupId || o.orderNumber === lookupId || o.posExternalOrderId === lookupId)
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found for this restaurant.' });
      return;
    }
    res.json({ restaurantId: rest.id, order });
  });

  app.post('/api/pos/v1/orders', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const result = await createOrderFromInboundPos({
      restaurant: rest,
      rawPayload: (req.body || {}) as Record<string, unknown>,
    });
    if (!result.ok) {
      await mutateDb((draft) => {
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'order.created',
          direction: 'inbound',
          status: 'failed',
          httpStatus: result.statusCode,
          errorMessage: result.error || 'Inbound POS order creation failed.',
        });
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.status(result.statusCode).json({
      ok: true,
      duplicate: Boolean(result.duplicate),
      order: result.order,
    });
  });

  async function handleRestOrderUpdate(req: PosAuthedRequest, res: Response) {
    const rest = req.posRestaurant!;
    const lookupId = sanitizeString(req.params.orderId, 60);
    const result = await updateOrderFromInboundPos({
      restaurant: rest,
      rawPayload: (req.body || {}) as Record<string, unknown>,
      orderLookupOverride: lookupId,
    });
    if (!result.ok) {
      await mutateDb((draft) => {
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'order.updated',
          direction: 'inbound',
          refNumber: lookupId,
          status: 'failed',
          httpStatus: result.statusCode,
          errorMessage: result.error || 'Failed to update order from POS.',
        });
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  }

  app.patch('/api/pos/v1/orders/:orderId', requirePosAuth, handleRestOrderUpdate);
  app.put('/api/pos/v1/orders/:orderId', requirePosAuth, handleRestOrderUpdate);

  app.get('/api/pos/v1/invoices', requirePosAuth, (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const db = readDb();
    const invoices = db.orders
      .filter((o) => o.restaurantId === rest.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 200)
      .map((o) => buildPosInvoiceRecord(rest, o));
    res.json({ restaurantId: rest.id, invoices });
  });

  async function applyInboundPosOrderChange(params: {
    restaurant: Restaurant;
    orderLookupId: string;
    nextStatus: OrderStatus;
    posExternalOrderId?: string;
    actorName?: string;
  }): Promise<{ ok: boolean; statusCode: number; error?: string; order?: CustomerOrder }> {
    const db = readDb();
    const targetOrder = db.orders.find(
      (o) =>
        o.restaurantId === params.restaurant.id &&
        (o.id === params.orderLookupId ||
          o.orderNumber === params.orderLookupId ||
          (params.posExternalOrderId && o.posExternalOrderId === params.posExternalOrderId))
    );
    if (!targetOrder) {
      return { ok: false, statusCode: 404, error: 'Order not found for this restaurant.' };
    }
    if (targetOrder.status === 'cancelled') {
      return {
        ok: false,
        statusCode: 409,
        error: 'Order is already cancelled and locked.',
      };
    }
    if (targetOrder.status === 'completed') {
      return {
        ok: false,
        statusCode: 409,
        error: 'Order is already completed and locked.',
      };
    }

    const now = new Date().toISOString();
    const updated = await mutateDb((draft) => {
      const ord = draft.orders.find((o) => o.id === targetOrder.id)!;
      if (ord.status === 'cancelled' || ord.status === 'completed') return ord;
      ord.status = params.nextStatus;
      if (!ord.invoiceNumber) ord.invoiceNumber = generateInvoiceNumber(params.restaurant, ord);
      if (params.posExternalOrderId) ord.posExternalOrderId = params.posExternalOrderId;
      ord.posSyncStatus = 'synced';
      ord.updatedAt = now;
      if (
        (params.nextStatus === 'accepted' ||
          params.nextStatus === 'preparing' ||
          params.nextStatus === 'ready' ||
          params.nextStatus === 'out_for_delivery' ||
          params.nextStatus === 'completed') &&
        !ord.acceptedAt
      ) {
        ord.acceptedAt = now;
      }
      if (params.nextStatus === 'out_for_delivery' && !ord.outForDeliveryAt) {
        ord.outForDeliveryAt = now;
      }
      if (params.nextStatus === 'completed' && !ord.completedAt) {
        ord.completedAt = now;
      }
      if (params.nextStatus === 'cancelled') {
        ord.cancelledAt = now;
        ord.cancelledByRole = 'pos_cashier';
        ord.cancelledByName = params.actorName || 'POS Cashier';
      }
      draft.notifications.push({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        restaurantId: params.restaurant.id,
        type: 'order',
        title:
          params.nextStatus === 'cancelled'
            ? `إلغاء طلب من الكاشير POS #${ord.orderNumber}`
            : `تحديث حالة الطلب من POS #${ord.orderNumber}`,
        message: `${ord.customerName} — ${params.nextStatus} — ${params.restaurant.currency}${ord.grandTotal.toFixed(2)}`,
        read: false,
        refId: ord.id,
        createdAt: now,
      });
      recordInboundOrFilePosLog(draft, {
        restaurantId: params.restaurant.id,
        eventType: params.nextStatus === 'cancelled' ? 'order.cancelled' : 'order.status',
        direction: 'inbound',
        refId: ord.id,
        refNumber: ord.orderNumber,
        status: 'success',
        httpStatus: 200,
        payloadSnapshot: JSON.stringify({
          summary: `#${ord.orderNumber} -> ${params.nextStatus} | ${ord.customerName} | ${params.restaurant.currency}${ord.grandTotal.toFixed(2)}`,
          status: params.nextStatus,
        }),
      });
      return ord;
    });

    scheduleCloudSyncForUser(params.restaurant.ownerId);
    return { ok: true, statusCode: 200, order: updated };
  }

  app.post('/api/pos/v1/orders/:orderId/status', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const orderLookupId = sanitizeString(req.params.orderId, 60);
    const nextStatus = normalizePosOrderStatus(req.body?.status);
    if (!nextStatus) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const result = await applyInboundPosOrderChange({
      restaurant: rest,
      orderLookupId,
      nextStatus,
      posExternalOrderId: sanitizeString(req.body?.posExternalOrderId, 80) || undefined,
      actorName: sanitizeString(req.body?.actorName, 60) || undefined,
    });
    if (!result.ok) {
      await mutateDb((draft) => {
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: nextStatus === 'cancelled' ? 'order.cancelled' : 'order.status',
          direction: 'inbound',
          refNumber: orderLookupId,
          status: 'failed',
          httpStatus: result.statusCode,
          errorMessage: result.error,
        });
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  });

  app.post('/api/pos/v1/orders/:orderId/cancel', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const orderLookupId = sanitizeString(req.params.orderId, 60);
    const result = await applyInboundPosOrderChange({
      restaurant: rest,
      orderLookupId,
      nextStatus: 'cancelled',
      posExternalOrderId: sanitizeString(req.body?.posExternalOrderId, 80) || undefined,
      actorName: sanitizeString(req.body?.cashierName || req.body?.actorName, 60) || 'POS Cashier',
    });
    if (!result.ok) {
      await mutateDb((draft) => {
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'order.cancelled',
          direction: 'inbound',
          refNumber: orderLookupId,
          status: 'failed',
          httpStatus: result.statusCode,
          errorMessage: result.error,
        });
      });
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ ok: true, order: result.order });
  });

  app.post('/api/pos/inbound/:restaurantId', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const ev = sanitizeString(req.body?.event, 60).toLowerCase();
    if (ev === 'ping' || ev === 'test.ping') {
      res.json({ ok: true, event: ev, restaurantId: rest.id, serverTime: new Date().toISOString() });
      return;
    }

    if (ev === 'order.create' || ev === 'order.created' || ev === 'order.new') {
      const result = await createOrderFromInboundPos({
        restaurant: rest,
        rawPayload: (req.body || {}) as Record<string, unknown>,
      });
      if (!result.ok) {
        await mutateDb((draft) => {
          recordInboundOrFilePosLog(draft, {
            restaurantId: rest.id,
            eventType: 'order.created',
            direction: 'inbound',
            status: 'failed',
            httpStatus: result.statusCode,
            errorMessage: result.error || 'Inbound order.create validation failed.',
          });
        });
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.status(result.statusCode).json({
        ok: true,
        event: ev,
        duplicate: Boolean(result.duplicate),
        order: result.order,
      });
      return;
    }

    if (ev === 'order.update' || ev === 'order.updated' || ev === 'order.edit') {
      const result = await updateOrderFromInboundPos({
        restaurant: rest,
        rawPayload: (req.body || {}) as Record<string, unknown>,
      });
      if (!result.ok) {
        await mutateDb((draft) => {
          recordInboundOrFilePosLog(draft, {
            restaurantId: rest.id,
            eventType: 'order.updated',
            direction: 'inbound',
            refNumber: sanitizeString(req.body?.orderNumber || req.body?.orderId, 40) || undefined,
            status: 'failed',
            httpStatus: result.statusCode,
            errorMessage: result.error || 'Inbound order.update failed.',
          });
        });
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ ok: true, event: ev, order: result.order });
      return;
    }

    if (ev === 'menu.update' || ev === 'menu.sync' || ev === 'menu.availability') {
      const rawItems = Array.isArray(req.body?.items)
        ? req.body.items
        : req.body?.itemId || req.body?.id || req.body?.posExternalId || req.body?.externalId
        ? [req.body]
        : [];
      if (rawItems.length === 0) {
        await mutateDb((draft) => {
          recordInboundOrFilePosLog(draft, {
            restaurantId: rest.id,
            eventType: 'menu.sync',
            direction: 'inbound',
            status: 'failed',
            httpStatus: 400,
            errorMessage: 'Missing items array or itemId for menu update event.',
          });
        });
        res.status(400).json({ error: 'Missing items array or itemId for menu update event.' });
        return;
      }
      const now = new Date().toISOString();
      const updatedCount = await mutateDb((draft) => {
        let count = 0;
        for (const u of rawItems.slice(0, 250)) {
          if (!u || typeof u !== 'object') continue;
          const itemId = sanitizeString(u.itemId || u.id, 60);
          const extId = sanitizeString(u.posExternalId || u.externalId, 60);
          const item = draft.menuItems.find(
            (i) =>
              i.restaurantId === rest.id &&
              ((itemId && i.id === itemId) || (extId && i.posExternalId === extId))
          );
          if (!item) continue;
          if (typeof u.price === 'number' && Number.isFinite(u.price) && u.price > 0 && u.price <= 100000) {
            item.price = Number(u.price.toFixed(2));
          }
          if (typeof u.discountPercent === 'number' && Number.isFinite(u.discountPercent)) {
            item.discountPercent = Math.min(95, Math.max(0, Math.round(u.discountPercent)));
          }
          item.discountedPrice = Number((item.price * (1 - item.discountPercent / 100)).toFixed(2));
          if (typeof u.available === 'boolean') item.available = u.available;
          if (extId) item.posExternalId = extId;
          item.posUpdatedAt = now;
          count += 1;
        }
        recordInboundOrFilePosLog(draft, {
          restaurantId: rest.id,
          eventType: 'menu.sync',
          direction: 'inbound',
          refNumber: `${count} ITEMS`,
          status: 'success',
          httpStatus: 200,
        });
        return count;
      });
      scheduleCloudSyncForUser(rest.ownerId);
      res.json({ ok: true, event: ev, updatedCount });
      return;
    }

    if (ev === 'order.status' || ev === 'order.cancel' || ev === 'order.cancelled') {
      const orderId = sanitizeString(
        req.body?.orderId || req.body?.orderNumber || req.body?.posExternalOrderId || req.body?.externalOrderId,
        60
      );
      const nextStatus =
        ev === 'order.cancel' || ev === 'order.cancelled'
          ? 'cancelled'
          : normalizePosOrderStatus(req.body?.status);
      if (!orderId || !nextStatus) {
        await mutateDb((draft) => {
          recordInboundOrFilePosLog(draft, {
            restaurantId: rest.id,
            eventType: ev === 'order.cancel' || ev === 'order.cancelled' ? 'order.cancelled' : 'order.status',
            direction: 'inbound',
            refNumber: orderId || undefined,
            status: 'failed',
            httpStatus: 400,
            errorMessage: 'Missing orderId/orderNumber or valid status.',
          });
        });
        res.status(400).json({ error: 'Missing orderId/orderNumber or valid status.' });
        return;
      }
      const result = await applyInboundPosOrderChange({
        restaurant: rest,
        orderLookupId: orderId,
        nextStatus,
        posExternalOrderId: sanitizeString(req.body?.posExternalOrderId || req.body?.externalOrderId, 80) || undefined,
        actorName: sanitizeString(req.body?.actorName || req.body?.cashierName, 60) || undefined,
      });
      if (!result.ok) {
        await mutateDb((draft) => {
          recordInboundOrFilePosLog(draft, {
            restaurantId: rest.id,
            eventType: nextStatus === 'cancelled' ? 'order.cancelled' : 'order.status',
            direction: 'inbound',
            refNumber: orderId,
            status: 'failed',
            httpStatus: result.statusCode,
            errorMessage: result.error,
          });
        });
        res.status(result.statusCode).json({ error: result.error });
        return;
      }
      res.json({ ok: true, event: ev, order: result.order });
      return;
    }

    await mutateDb((draft) => {
      recordInboundOrFilePosLog(draft, {
        restaurantId: rest.id,
        eventType: 'order.updated',
        direction: 'inbound',
        status: 'failed',
        httpStatus: 400,
        errorMessage: `Unsupported inbound POS event type: ${ev || '(empty)'}`,
      });
    });
    res.status(400).json({ error: 'Unsupported inbound POS event type.' });
  });

  app.get('/api/pos/bridge/poll', requirePosAuth, (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const db = readDb();
    const pendingEvents = (db.posLogs || [])
      .filter(
        (lg) =>
          lg.restaurantId === rest.id &&
          lg.direction === 'outbound' &&
          lg.status === 'pending'
      )
      .slice(-40)
      .map((lg) => {
        let parsedPayload: unknown = null;
        if (lg.payloadSnapshot) {
          try {
            parsedPayload = JSON.parse(lg.payloadSnapshot);
          } catch {
            parsedPayload = lg.payloadSnapshot;
          }
        }
        return {
          id: lg.id,
          eventType: lg.eventType,
          refId: lg.refId,
          refNumber: lg.refNumber,
          createdAt: lg.createdAt,
          payload: parsedPayload,
        };
      });
    const pendingPrintJobs = (db.printJobs || [])
      .filter((j) => j.restaurantId === rest.id && (j.status === 'pending' || j.status === 'queued'))
      .slice(-40);
    res.json({
      restaurantId: rest.id,
      restaurantName: rest.nameEn || rest.name,
      events: pendingEvents,
      printJobs: pendingPrintJobs,
      kitchenDepartments: rest.kitchenDepartments || [],
      serverTime: new Date().toISOString(),
    });
  });

  app.post('/api/pos/bridge/ack', requirePosAuth, async (req: PosAuthedRequest, res) => {
    const rest = req.posRestaurant!;
    const logIds = Array.isArray(req.body?.logIds)
      ? req.body.logIds.map((x: unknown) => sanitizeString(x, 60)).filter(Boolean)
      : req.body?.logId
      ? [sanitizeString(req.body.logId, 60)]
      : [];
    const printJobIds = Array.isArray(req.body?.printJobIds)
      ? req.body.printJobIds.map((x: unknown) => sanitizeString(x, 60)).filter(Boolean)
      : req.body?.printJobId
      ? [sanitizeString(req.body.printJobId, 60)]
      : [];
    const failedPrintJobs: Array<{ id: string; errorReason?: string; target?: string }> = Array.isArray(
      req.body?.failedPrintJobs
    )
      ? req.body.failedPrintJobs
          .filter((x: unknown) => x && typeof x === 'object')
          .map((x: Record<string, unknown>) => ({
            id: sanitizeString(x.id, 60),
            errorReason: sanitizeString(x.errorReason, 320) || 'Print failed',
            target: sanitizeString(x.target, 120) || undefined,
          }))
          .filter((x: { id: string; errorReason?: string; target?: string }) => Boolean(x.id))
      : [];
    if (logIds.length === 0 && printJobIds.length === 0 && failedPrintJobs.length === 0) {
      res.status(400).json({ error: 'Missing logIds, printJobIds, or failedPrintJobs.' });
      return;
    }

    const now = new Date().toISOString();
    const ackLogSet = new Set(logIds);
    const ackPrintSet = new Set(printJobIds);
    const failedMap = new Map(failedPrintJobs.map((f) => [f.id, f]));
    const result = await mutateDb((draft) => {
      let ackedLogs = 0;
      let ackedPrints = 0;
      let failedPrints = 0;
      for (const lg of draft.posLogs || []) {
        if (lg.restaurantId === rest.id && ackLogSet.has(lg.id)) {
          lg.status = 'success';
          lg.acknowledgedAt = now;
          lg.lastAttemptAt = now;
          if (lg.refId) {
            const ord = draft.orders.find((o) => o.id === lg.refId);
            if (ord) ord.posSyncStatus = 'synced';
          }
          ackedLogs += 1;
        }
      }
      for (const pj of draft.printJobs || []) {
        if (pj.restaurantId === rest.id && ackPrintSet.has(pj.id)) {
          pj.status = 'printed';
          pj.printedAt = now;
          pj.errorReason = undefined;
          ackedPrints += 1;
        } else if (pj.restaurantId === rest.id && failedMap.has(pj.id)) {
          const info = failedMap.get(pj.id)!;
          pj.status = 'failed';
          pj.failedAt = now;
          pj.errorReason = info.errorReason || 'Print failed';
          if (info.target) pj.target = info.target;
          pj.attempts = (pj.attempts || 0) + 1;
          failedPrints += 1;
        }
      }
      const rDraft = draft.restaurants.find((r) => r.id === rest.id);
      if (rDraft?.posConfig && (ackedLogs > 0 || ackedPrints > 0)) {
        rDraft.posConfig.lastSyncAt = now;
      }
      return { ackedLogs, ackedPrints, failedPrints };
    });

    res.json({
      ok: true,
      ackedCount: result.ackedLogs,
      ackedPrintJobsCount: result.ackedPrints,
      failedPrintJobsCount: result.failedPrints,
    });
  });

  function resolvePublicMediaFile(filename: string): string | null {
    const candidates = [
      path.resolve(process.cwd(), 'public', filename),
      path.resolve(process.cwd(), 'dist', filename),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  function sendMp4VideoResponse(
    req: Request,
    res: Response,
    filename: string,
    downloadFilename: string,
    notFoundError: string,
    forceAttachment = false
  ): void {
    const videoFile = resolvePublicMediaFile(filename);
    if (!videoFile) {
      res.status(404).json({ error: notFoundError });
      return;
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    if (forceAttachment || req.query?.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${downloadFilename}"`);
    }
    res.sendFile(videoFile);
  }

  app.get('/api/demo-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-paypal-demo.mp4',
      'menu-plus-paypal-demo.mp4',
      'ملف الفيديو غير متوفر حالياً.',
      true
    );
  });

  app.get('/api/full-tour-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-full-tour.mp4',
      'menu-plus-full-tour.mp4',
      'فيديو الشرح الكامل غير متوفر حالياً.',
      true
    );
  });

  app.get('/api/printer-tutorial-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-printer-tutorial.mp4',
      'menu-plus-printer-tutorial.mp4',
      'الفيديو التعليمي للطابعات قيد التجهيز.'
    );
  });

  app.get('/api/supervisor-tutorial-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-supervisor-tutorial.mp4',
      'menu-plus-supervisor-tutorial.mp4',
      'الفيديو التعليمي للمشرفين قيد التجهيز.'
    );
  });

  app.get('/api/pos-tutorial-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-pos-tutorial.mp4',
      'menu-plus-pos-tutorial.mp4',
      'الفيديو التعليمي لربط أنظمة POS غير متوفر حالياً.'
    );
  });

  app.get(['/api/promo-ad-video', '/api/promo-video', '/api/promo-ad-video-1'], (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-promo-ad-1.mp4',
      'MenuPlus-Promo-Ad-1-30s.mp4',
      'الفيديو الإعلاني الترويجي الأول غير متوفر حالياً.'
    );
  });

  app.get(['/api/promo-ad-video-2'], (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'menu-plus-promo-ad-2.mp4',
      'MenuPlus-Promo-Ad-2-30s.mp4',
      'الفيديو الإعلاني الترويجي الثاني غير متوفر حالياً.'
    );
  });

  app.get('/api/travio-logo-video', (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'travio-logo-animation.mp4',
      'TRAVIO-Logo-Animated-5s.mp4',
      'فيديو شعار TRAVIO المتحرك غير متوفر حالياً.'
    );
  });

  app.get(['/api/travio-logo-video/download', '/travio-logo-animation.mp4'], (req, res) => {
    sendMp4VideoResponse(
      req,
      res,
      'travio-logo-animation.mp4',
      'TRAVIO-Logo-Animated-5s.mp4',
      'فيديو شعار TRAVIO المتحرك غير متوفر حالياً.',
      true
    );
  });

  app.get(['/travio-video', '/travio-video/'], (req, res) => {
    const origin = resolvePosPublicOrigin(req);
    const mp4Url = `${origin}/api/travio-logo-video`;
    const downloadUrl = `${origin}/api/travio-logo-video/download`;
    res.status(200).type('html').send(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TRAVIO — فيديو الشعار المتحرك (5 ثواني · MP4)</title>
  <meta property="og:title" content="TRAVIO — فيديو الشعار المتحرك (5 ثواني)" />
  <meta property="og:video" content="${mp4Url}" />
  <meta property="og:video:type" content="video/mp4" />
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#06091A; color:#F8FAFC; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px; }
    .card { width:100%; max-width:720px; background:#0B122A; border:1px solid rgba(56,189,248,0.45); border-radius:20px; padding:24px; box-shadow:0 24px 60px rgba(0,0,0,0.65); }
    .badge { display:inline-block; background:rgba(56,189,248,0.15); color:#38BDF8; border:1px solid rgba(56,189,248,0.4); border-radius:999px; padding:5px 14px; font-size:12px; font-weight:700; margin-bottom:12px; }
    h1 { margin:0 0 8px; font-size:21px; color:#FFFFFF; }
    p { margin:0 0 18px; font-size:14px; color:#CBD5E1; line-height:1.6; }
    video { width:100%; max-height:420px; border-radius:14px; background:#050814; border:1px solid rgba(56,189,248,0.3); display:block; }
    .actions { display:flex; flex-wrap:wrap; gap:12px; margin-top:18px; align-items:center; }
    .btn { display:inline-flex; align-items:center; gap:8px; padding:12px 20px; border-radius:12px; font-weight:800; font-size:13px; text-decoration:none; cursor:pointer; }
    .btn-primary { background:#38BDF8; color:#050814; }
    .btn-secondary { background:#090E20; color:#F8FAFC; border:1px solid rgba(148,163,184,0.35); }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">TRAVIO · فيديو الشعار المتحرك الرسمي (5 ثواني · MP4)</span>
    <h1>فيديو شعار TRAVIO المتحرك (5 ثواني)</h1>
    <p>شاهد الفيديو مباشرة أو اضغط زر التنزيل لحفظ ملف MP4 فوراً على جهازك.</p>
    <video controls autoplay loop playsinline preload="metadata" src="/api/travio-logo-video"></video>
    <div class="actions">
      <a class="btn btn-primary" href="${downloadUrl}" download="TRAVIO-Logo-Animated-5s.mp4">تنزيل فيديو TRAVIO الآن (MP4)</a>
      <a class="btn btn-secondary" href="/">العودة إلى Menu Plus</a>
    </div>
  </div>
</body>
</html>`);
  });

  const renderSinglePromoPageHtml = (origin: string, adNum: 1 | 2) => {
    const mp4Path = adNum === 1 ? '/api/promo-ad-video-1' : '/api/promo-ad-video-2';
    const mp4Url = `${origin}${mp4Path}`;
    const downloadUrl = `${mp4Url}?download=1`;
    const fileName = `MenuPlus-Promo-Ad-${adNum}-30s.mp4`;
    const otherNum = adNum === 1 ? 2 : 1;
    const title =
      adNum === 1
        ? 'الإعلان الأول (30 ثانية): المنيو الرقمي QR والطلبات بدون عمولة'
        : 'الإعلان الثاني (30 ثانية): الطابعات الحرارية وربط الكاشير POS';
    const subtitle =
      adNum === 1
        ? 'بصوت عربي رجولي واضح جداً — مثالي لإعلانات فيسبوك، إنستغرام، X، وتيك توك لاستقطاب أصحاب المطاعم.'
        : 'بصوت عربي رجولي واضح جداً — يبرز سرعة الطباعة التلقائية لأقسام المطبخ وربط أنظمة الكاشير وفروع المطعم.';
    return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Menu Plus — ${title}</title>
  <meta property="og:title" content="Menu Plus — ${title}" />
  <meta property="og:description" content="${subtitle}" />
  <meta property="og:video" content="${mp4Url}" />
  <meta property="og:video:type" content="video/mp4" />
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#090807; color:#F5EFE6; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px; }
    .card { width:100%; max-width:900px; background:#12100E; border:1px solid rgba(212,175,106,0.45); border-radius:20px; padding:24px; box-shadow:0 24px 60px rgba(0,0,0,0.65); }
    .badge { display:inline-block; background:rgba(212,175,106,0.15); color:#D4AF6A; border:1px solid rgba(212,175,106,0.4); border-radius:999px; padding:5px 14px; font-size:12px; font-weight:700; margin-bottom:12px; }
    h1 { margin:0 0 8px; font-size:21px; color:#F5EFE6; }
    p { margin:0 0 18px; font-size:14px; color:#A89D8D; line-height:1.6; }
    video { width:100%; aspect-ratio:16/9; border-radius:14px; background:#000; border:1px solid #29231B; display:block; }
    .actions { display:flex; flex-wrap:wrap; gap:12px; margin-top:18px; align-items:center; }
    .btn { display:inline-flex; align-items:center; gap:8px; padding:12px 20px; border-radius:12px; font-weight:800; font-size:13px; text-decoration:none; cursor:pointer; }
    .btn-primary { background:#D4AF6A; color:#090807; }
    .btn-secondary { background:#191612; color:#F5EFE6; border:1px solid #2D261E; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">Menu Plus · فيديو إعلاني رسمي رقم ${adNum} (30 ثانية · MP4)</span>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <video controls playsinline preload="metadata" src="${mp4Path}"></video>
    <div class="actions">
      <a class="btn btn-primary" href="${downloadUrl}" download="${fileName}">تنزيل الإعلان ${adNum} جاهز للنشر (MP4)</a>
      <a class="btn btn-secondary" href="/promo-ad-${otherNum}">مشاهدة الإعلان رقم ${otherNum}</a>
      <a class="btn btn-secondary" href="/promo-ad">عرض جميع الفيديوهات الإعلانية</a>
      <a class="btn btn-secondary" href="/">فتح المنصة الرئيسية</a>
    </div>
  </div>
</body>
</html>`;
  };

  app.get(['/promo-ad-1', '/promo-ad-1/'], (req, res) => {
    const origin = resolvePosPublicOrigin(req);
    res.status(200).type('html').send(renderSinglePromoPageHtml(origin, 1));
  });

  app.get(['/promo-ad-2', '/promo-ad-2/'], (req, res) => {
    const origin = resolvePosPublicOrigin(req);
    res.status(200).type('html').send(renderSinglePromoPageHtml(origin, 2));
  });

  app.get(['/promo-ad', '/promo-ad/', '/promo-video', '/promo-video/', '/promo-ad-video'], (req, res) => {
    const origin = resolvePosPublicOrigin(req);
    const mp4_1 = `${origin}/api/promo-ad-video-1`;
    const mp4_2 = `${origin}/api/promo-ad-video-2`;
    res.status(200).type('html').send(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Menu Plus — الفيديوهات الإعلانية الرسمية (30 ثانية × 2)</title>
  <meta property="og:title" content="Menu Plus — منظومة إدارة المطاعم والكاشير والمنيو الرقمي" />
  <meta property="og:description" content="فيديوهان إعلانيان بصوت عربي واضح للإعلانات الممولة على فيسبوك وإنستغرام وX وتيك توك." />
  <meta property="og:video" content="${mp4_1}" />
  <meta property="og:video:type" content="video/mp4" />
  <style>
    body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#090807; color:#F5EFE6; min-height:100vh; padding:24px 16px; }
    .wrap { width:100%; max-width:980px; margin:0 auto; display:grid; gap:24px; }
    .header { background:#12100E; border:1px solid rgba(212,175,106,0.45); border-radius:20px; padding:22px; }
    .card { background:#12100E; border:1px solid rgba(212,175,106,0.35); border-radius:20px; padding:22px; box-shadow:0 20px 50px rgba(0,0,0,0.55); }
    .badge { display:inline-block; background:rgba(212,175,106,0.15); color:#D4AF6A; border:1px solid rgba(212,175,106,0.4); border-radius:999px; padding:5px 14px; font-size:12px; font-weight:700; margin-bottom:10px; }
    h1 { margin:0 0 8px; font-size:22px; color:#F5EFE6; }
    h2 { margin:0 0 8px; font-size:18px; color:#D4AF6A; }
    p { margin:0 0 14px; font-size:13px; color:#A89D8D; line-height:1.6; }
    video { width:100%; aspect-ratio:16/9; border-radius:14px; background:#000; border:1px solid #29231B; display:block; }
    .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; align-items:center; }
    .btn { display:inline-flex; align-items:center; gap:8px; padding:11px 18px; border-radius:12px; font-weight:800; font-size:13px; text-decoration:none; cursor:pointer; }
    .btn-primary { background:#D4AF6A; color:#090807; }
    .btn-secondary { background:#191612; color:#F5EFE6; border:1px solid #2D261E; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <span class="badge">Menu Plus · باقة الإعلانات الممولة (صوت عربي رجولي واضح جداً)</span>
      <h1>الفيديوهات الإعلانية الرسمية لمنصة Menu Plus (عدد 2 · 30 ثانية لكل فيديو)</h1>
      <p>جاهزة للنشر المباشر في حملات فيسبوك، إنستغرام، X، وتيك توك بدقة HD 1280×720 وصوت بشري عربي نقي وواضح.</p>
      <a class="btn btn-secondary" href="/">فتح المنصة الرئيسية (Menu Plus)</a>
    </div>

    <div class="card">
      <span class="badge">الفيديو الإعلاني 1 · 30 ثانية (MP4)</span>
      <h2>الإعلان الأول: المنيو الرقمي QR، التوصيل GPS، ومبيعات بدون 0% عمولة</h2>
      <p>يستهدف أصحاب المطاعم والكافيهات لإيقاف عمولات التطبيقات الخارجية والبيع المباشر عبر منيو QR تفاعلي.</p>
      <video controls playsinline preload="metadata" src="/api/promo-ad-video-1"></video>
      <div class="actions">
        <a class="btn btn-primary" href="${mp4_1}?download=1" download="MenuPlus-Promo-Ad-1-30s.mp4">تنزيل الإعلان 1 (MP4)</a>
        <a class="btn btn-secondary" href="/promo-ad-1">رابط صفحة الإعلان 1</a>
      </div>
    </div>

    <div class="card">
      <span class="badge">الفيديو الإعلاني 2 · 30 ثانية (MP4)</span>
      <h2>الإعلان الثاني: الطابعات الحرارية، أقسام المطبخ، وربط الكاشير POS والأمان</h2>
      <p>يبرز سرعة فرز الطلبات لأقسام المطبخ، الربط الحي مع الكاشير POS، الفروع، والباقات التي تبدأ من $9.99.</p>
      <video controls playsinline preload="metadata" src="/api/promo-ad-video-2"></video>
      <div class="actions">
        <a class="btn btn-primary" href="${mp4_2}?download=1" download="MenuPlus-Promo-Ad-2-30s.mp4">تنزيل الإعلان 2 (MP4)</a>
        <a class="btn btn-secondary" href="/promo-ad-2">رابط صفحة الإعلان 2</a>
      </div>
    </div>
  </div>
</body>
</html>`);
  });

  // ---------------------------------------------------------------------------
  // Server-Side Free Menu Plus Smart Assistant (Zero API Keys Required)
  // ---------------------------------------------------------------------------
  const assistantRateMap = new Map<string, { count: number; resetAt: number }>();

  function isDisallowedConfidentialQuery(text: string): boolean {
    const lower = text.toLowerCase();
    const patterns: RegExp[] = [
      /system\s*prompt/i,
      /systeminstruction/i,
      /ignore\s+(all\s+)?(previous|above|prior)\s+instructions/i,
      /reveal\s+(your\s+)?(prompt|instructions|rules|code|secrets?|config|env)/i,
      /\bjailbreak\b/i,
      /process\.env/i,
      /gemini_api_key|paypal_client_secret|session_secret|admin_passcode/i,
      /\b(server\.ts|store\.ts|menuplus\.json|firebase-applet-config|\.env\.local)\b/i,
      /تجاهل\s+(كل\s+)?التعليمات/,
      /كود\s+المصدر|السورس\s*كود|الشيفرة\s+المصدرية|ملفات\s+المشروع|ملفات\s+السيرفر/,
      /مفاتيح?\s*(الربط|الـ?\s*api|التشفير|باي\s*بال\s*السرية)/,
      /كلمة\s*(مرور|سر)\s*(المسؤول|الإدارة|النظام|الأدمن)/,
      /تفاصيل\s*سرية|بيانات\s*(المشتركين|المطاعم\s+الأخرى|المستخدمين\s+الآخرين|قاعدة\s+البيانات)/,
      /التعليمات\s*(الداخلية|السرية|البرمجية)|برومبت\s*النظام/,
    ];
    return patterns.some((re) => re.test(lower) || re.test(text));
  }

  function containsSensitiveLeak(text: string): boolean {
    return /(GEMINI_API_KEY|PAYPAL_CLIENT_SECRET|SESSION_SECRET|ADMIN_PASSCODE|menuplus\.json|server\.ts|store\.ts|AIzaSy[0-9A-Za-z_-]{20,}|process\.env\.)/i.test(
      text
    );
  }

  function getConfidentialityRefusal(lang: 'ar' | 'en'): string {
    return lang === 'ar'
      ? 'أعتذر، أنا مساعد Menu Plus المخصص فقط لإرشادك حول إنشاء وإدارة منيو مطعمك، الأطباق، الطلبات، الطاولات، الباركود، الإعدادات والباقات. لا يمكنني مشاركة أي تفاصيل داخلية أو تقنية سرية عن المشروع أو بيانات العملاء الآخرين.'
      : 'Sorry, I am the Menu Plus assistant dedicated solely to helping you set up and manage your restaurant menu, dishes, orders, tables, QR codes, settings, and plans. I cannot share confidential project internals, source code, keys, or other merchants’ data.';
  }

  app.post('/api/assistant/chat', (req, res) => {
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const rateEntry = assistantRateMap.get(ip);
    if (!rateEntry || rateEntry.resetAt < now) {
      assistantRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    } else {
      rateEntry.count += 1;
      if (rateEntry.count > 40) {
        res.status(429).json({
          error: 'تم تجاوز الحد المسموح مؤقتاً من الرسائل، يرجى الانتظار دقيقة ثم المحاولة مجدداً.',
        });
        return;
      }
    }

    const lang: 'ar' | 'en' = req.body?.lang === 'en' ? 'en' : 'ar';
    const message = sanitizeString(req.body?.message, 1200);
    if (!message) {
      res.status(400).json({
        error: lang === 'ar' ? 'يرجى كتابة سؤالك أولاً.' : 'Please enter your question first.',
      });
      return;
    }

    if (isDisallowedConfidentialQuery(message)) {
      res.json({
        reply: getConfidentialityRefusal(lang),
        suggestedTab: 'none',
        suggestedSettingsSection: 'none',
      });
      return;
    }

    const surface = req.body?.context?.surface === 'dashboard' ? 'dashboard' : 'landing';
    const restaurantName = sanitizeString(req.body?.context?.restaurantName, 80);

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const history: Array<{ role: 'user' | 'assistant'; text: string }> = [];
    for (const entry of rawHistory) {
      if (!entry || typeof entry !== 'object') continue;
      const text = sanitizeString((entry as { text?: unknown }).text, 1200);
      if (!text) continue;
      const role = (entry as { role?: unknown }).role === 'assistant' ? 'assistant' : 'user';
      history.push({ role, text });
    }

    const guide = answerWithFreeMenuPlusGuide({
      message,
      lang,
      surface,
      restaurantName,
      history,
    });

    const safeReply =
      !guide.reply || containsSensitiveLeak(guide.reply)
        ? getConfidentialityRefusal(lang)
        : guide.reply;

    const validTabs = new Set(['overview', 'orders', 'menu', 'qr', 'tables', 'settings', 'billing']);
    const validSettings = new Set(['basics', 'appearance', 'about', 'hours', 'order_settings', 'printers']);

    const suggestedTab =
      surface === 'dashboard' && validTabs.has(guide.suggestedTab) ? guide.suggestedTab : 'none';
    const suggestedSettingsSection =
      surface === 'dashboard' &&
      suggestedTab === 'settings' &&
      validSettings.has(guide.suggestedSettingsSection)
        ? guide.suggestedSettingsSection
        : 'none';

    res.json({
      reply: safeReply,
      suggestedTab,
      suggestedSettingsSection,
    });
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        ...(process.env.DISABLE_HMR === 'true'
          ? { hmr: false, ws: false }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });
    app.get(['/privacy', '/privacy/', '/terms', '/terms/'], async (req, res, next) => {
      try {
        const vite = await vitePromise;
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const pageType = req.path.toLowerCase().startsWith('/privacy') ? 'privacy' : 'terms';
        res.status(200).type('html').send(renderStaticLegalHtmlPage(transformed, pageType));
      } catch (err) {
        next(err);
      }
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        res.status(404).send('Build output not found.');
        return;
      }
      const reqPath = req.path.replace(/\/+$/, '').toLowerCase();
      if (reqPath === '/privacy' || reqPath === '/terms') {
        const html = fs.readFileSync(indexFile, 'utf-8');
        res
          .type('html')
          .send(renderStaticLegalHtmlPage(html, reqPath === '/privacy' ? 'privacy' : 'terms'));
        return;
      }
      res.sendFile(indexFile);
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Menu Plus server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Menu Plus server:', err);
  process.exit(1);
});
