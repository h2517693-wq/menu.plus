import crypto from 'node:crypto';
import type {
  CustomerOrder,
  MenuCategory,
  MenuItem,
  OrderStatus,
  PosConfig,
  PosSyncEventType,
  PosSyncLog,
  Restaurant,
} from '../types.ts';
import type { DatabaseSchema } from './store.ts';
import { createDefaultPosConfig, mutateDb, readDb } from './store.ts';

export interface PosPlanCapabilities {
  canUsePosHub: boolean;
  canUseWebhookApi: boolean;
  canUseLocalBridge: boolean;
  canUseFileSync: boolean;
}

export function getRestaurantPosCapabilities(
  rest: Restaurant,
  isTrial: boolean,
  isExpired: boolean
): PosPlanCapabilities {
  if (rest.ownerId === 'system_showcase') {
    return {
      canUsePosHub: true,
      canUseWebhookApi: true,
      canUseLocalBridge: true,
      canUseFileSync: true,
    };
  }
  if (isExpired || isTrial) {
    return {
      canUsePosHub: false,
      canUseWebhookApi: false,
      canUseLocalBridge: false,
      canUseFileSync: false,
    };
  }
  if (rest.planId === 'pro' || rest.planId === 'enterprise') {
    return {
      canUsePosHub: true,
      canUseWebhookApi: true,
      canUseLocalBridge: true,
      canUseFileSync: true,
    };
  }
  // Starter plan & Free Trial: POS Integration Hub is reserved for Pro & Enterprise
  return {
    canUsePosHub: false,
    canUseWebhookApi: false,
    canUseLocalBridge: false,
    canUseFileSync: false,
  };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost')
  ) {
    return true;
  }
  // IPv4 literal check
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  // IPv6 private / link-local
  if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:') || h.startsWith('::ffff:127.')) {
    return true;
  }
  return false;
}

export function isSafeExternalPosWebhookUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function computePosSignature(secretKey: string, timestamp: string, payloadStr: string): string {
  return crypto
    .createHmac('sha256', secretKey)
    .update(`${timestamp}.${payloadStr}`)
    .digest('hex');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateInvoiceNumber(restaurant: Restaurant, order: CustomerOrder): string {
  if (order.invoiceNumber) return order.invoiceNumber;
  const code = (restaurant.slug || restaurant.id || 'MP')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase();
  return `INV-${code || 'MP'}-${order.orderNumber}`;
}

export function buildPosOrderPayload(
  restaurant: Restaurant,
  order: CustomerOrder,
  eventType: PosSyncEventType
): Record<string, unknown> {
  const invoiceNumber = generateInvoiceNumber(restaurant, order);
  const itemsText = order.items
    .slice(0, 4)
    .map((it) => `${it.quantity}x ${it.nameEn || it.name}`)
    .join(', ');
  const summary = `#${order.orderNumber} (${order.status}) | ${order.customerName} | ${order.currency}${order.grandTotal.toFixed(2)} | ${itemsText}${order.items.length > 4 ? ` +${order.items.length - 4}` : ''}`;

  return {
    event: eventType,
    summary,
    timestamp: new Date().toISOString(),
    restaurant: {
      id: restaurant.id,
      slug: restaurant.slug,
      name: restaurant.name,
      nameEn: restaurant.nameEn,
      taxNumber: restaurant.taxNumber || '',
      currency: restaurant.currency || 'USD',
    },
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      invoiceNumber,
      posExternalOrderId: order.posExternalOrderId || null,
      status: order.status,
      fulfillmentType: order.fulfillmentType,
      tableNumber: order.tableNumber || null,
      customer: {
        name: order.customerName,
        phone: order.customerPhone,
      },
      delivery:
        order.fulfillmentType === 'delivery'
          ? {
              location: order.deliveryLocation || '',
              buildingName: order.buildingName || '',
              floorNumber: order.floorNumber || '',
              apartmentNumber: order.apartmentNumber || '',
              lat: order.deliveryLat ?? null,
              lng: order.deliveryLng ?? null,
              mapUrl: order.deliveryMapUrl || '',
              notes: order.deliveryNotes || '',
              driverName: order.driverName || null,
              driverPhone: order.driverPhone || null,
              estimatedMinutes: order.estimatedMinutes ?? null,
            }
          : null,
      notes: order.deliveryNotes || '',
      payment: {
        method: order.paymentMethod || 'cash',
        status: order.status === 'cancelled' ? 'cancelled' : 'recorded',
      },
      items: order.items.map((it) => ({
        itemId: it.itemId,
        categoryId: it.categoryId || null,
        kitchenDepartmentId: it.kitchenDepartmentId || null,
        name: it.name,
        nameEn: it.nameEn,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent,
        finalUnitPrice: it.finalUnitPrice,
        lineTotal: it.lineTotal,
        notes: it.notes || '',
      })),
      subtotal: order.subtotal,
      totalDiscount: order.totalDiscount,
      deliveryFee: order.deliveryFee,
      grandTotal: order.grandTotal,
      currency: order.currency,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt || order.createdAt,
      acceptedAt: order.acceptedAt || null,
      outForDeliveryAt: order.outForDeliveryAt || null,
      completedAt: order.completedAt || null,
      cancelledAt: order.cancelledAt || null,
      cancelledByName: order.cancelledByName || null,
      cancelledByRole: order.cancelledByRole || null,
    },
  };
}

export function buildPosInvoiceRecord(restaurant: Restaurant, order: CustomerOrder) {
  return {
    invoiceNumber: generateInvoiceNumber(restaurant, order),
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    tableNumber: order.tableNumber || '',
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    paymentMethod: order.paymentMethod || 'cash',
    taxNumber: restaurant.taxNumber || '',
    currency: order.currency || restaurant.currency || 'USD',
    subtotal: order.subtotal,
    totalDiscount: order.totalDiscount,
    deliveryFee: order.deliveryFee,
    grandTotal: order.grandTotal,
    items: order.items,
    issuedAt: order.createdAt,
    completedAt: order.completedAt || null,
    cancelledAt: order.cancelledAt || null,
  };
}

function appendPosLogToDraft(draft: DatabaseSchema, log: PosSyncLog): void {
  if (!Array.isArray(draft.posLogs)) draft.posLogs = [];
  draft.posLogs.push(log);
  if (draft.posLogs.length > 800) {
    draft.posLogs = draft.posLogs.slice(-800);
  }
}

export function recordInboundOrFilePosLog(
  draft: DatabaseSchema,
  params: {
    restaurantId: string;
    eventType: PosSyncEventType;
    direction: 'outbound' | 'inbound' | 'export' | 'import';
    refId?: string;
    refNumber?: string;
    status?: 'success' | 'failed';
    httpStatus?: number;
    errorMessage?: string;
    payloadSnapshot?: string;
  }
): PosSyncLog {
  const now = new Date().toISOString();
  const log: PosSyncLog = {
    id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
    restaurantId: params.restaurantId,
    eventType: params.eventType,
    direction: params.direction,
    refId: params.refId,
    refNumber: params.refNumber,
    status: params.status || 'success',
    httpStatus: params.httpStatus,
    errorMessage: params.errorMessage,
    payloadSnapshot: params.payloadSnapshot ? params.payloadSnapshot.slice(0, 6000) : undefined,
    attempts: 1,
    createdAt: now,
    lastAttemptAt: now,
  };
  appendPosLogToDraft(draft, log);
  const rest = draft.restaurants.find((r) => r.id === params.restaurantId);
  if (rest?.posConfig && log.status === 'success') {
    rest.posConfig.lastSyncAt = now;
  }
  return log;
}

export async function dispatchPosWebhookForOrder(params: {
  restaurantId: string;
  order: CustomerOrder;
  eventType: PosSyncEventType;
  forceLogEvenWithoutUrl?: boolean;
}): Promise<PosSyncLog | null> {
  const db = readDb();
  const rest = db.restaurants.find((r) => r.id === params.restaurantId);
  if (!rest) return null;
  const isExpired =
    rest.subscriptionStatus === 'expired' ||
    Boolean(rest.subscriptionExpiresAt && Date.now() > new Date(rest.subscriptionExpiresAt).getTime());
  const isTrial = rest.subscriptionStatus === 'trial';
  if (!getRestaurantPosCapabilities(rest, isTrial, isExpired).canUsePosHub) return null;
  const pos: PosConfig = rest.posConfig || createDefaultPosConfig(rest.id);
  if (!pos.posEnabled) return null;

  const toggles = pos.syncToggles;
  if (params.eventType === 'order.created' || params.eventType === 'order.confirmed') {
    if (!toggles.syncNewOrders) return null;
  } else if (
    params.eventType === 'order.status' ||
    params.eventType === 'order.cancelled' ||
    params.eventType === 'order.updated'
  ) {
    if (!toggles.syncOrderStatusAndCancel && !toggles.syncNewOrders) return null;
  } else if (params.eventType === 'invoice.issued') {
    if (!toggles.syncInvoicesAndPayments) return null;
  }

  const payload = buildPosOrderPayload(rest, params.order, params.eventType);
  const payloadStr = JSON.stringify(payload);
  const now = new Date().toISOString();

  // Local Bridge mode queues pending event for cashier PC polling
  if (pos.mode === 'local_bridge') {
    const log: PosSyncLog = {
      id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: rest.id,
      eventType: params.eventType,
      direction: 'outbound',
      refId: params.order.id,
      refNumber: params.order.orderNumber,
      status: 'pending',
      payloadSnapshot: payloadStr.slice(0, 12000),
      attempts: 1,
      createdAt: now,
      lastAttemptAt: now,
    };
    await mutateDb((draft) => {
      appendPosLogToDraft(draft, log);
      const ordDraft = draft.orders.find((o) => o.id === params.order.id);
      if (ordDraft) ordDraft.posSyncStatus = 'pending';
    });
    return log;
  }

  if (pos.mode === 'file_sync') {
    return null;
  }

  // Webhook API Mode
  const webhookUrl = (pos.webhookUrl || '').trim();
  if (!webhookUrl) {
    const log: PosSyncLog = {
      id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: rest.id,
      eventType: params.eventType,
      direction: 'outbound',
      refId: params.order.id,
      refNumber: params.order.orderNumber,
      status: 'failed',
      errorMessage: 'لم يتم إدخال رابط Webhook URL الخارجي لنظام الـ POS — أضف الرابط ثم اضغط إعادة إرسال.',
      payloadSnapshot: payloadStr.slice(0, 12000),
      attempts: 1,
      createdAt: now,
      lastAttemptAt: now,
    };
    await mutateDb((draft) => {
      appendPosLogToDraft(draft, log);
      const ordDraft = draft.orders.find((o) => o.id === params.order.id);
      if (ordDraft) ordDraft.posSyncStatus = 'failed';
    });
    return log;
  }

  return sendSignedPosWebhook({
    rest,
    pos,
    eventType: params.eventType,
    refId: params.order.id,
    refNumber: params.order.orderNumber,
    payloadStr,
  });
}

export async function dispatchPosWebhookForMenuSync(
  restaurantId: string,
  itemsSnapshot: MenuItem[]
): Promise<PosSyncLog | null> {
  const db = readDb();
  const rest = db.restaurants.find((r) => r.id === restaurantId);
  if (!rest) return null;
  const isExpired =
    rest.subscriptionStatus === 'expired' ||
    Boolean(rest.subscriptionExpiresAt && Date.now() > new Date(rest.subscriptionExpiresAt).getTime());
  const isTrial = rest.subscriptionStatus === 'trial';
  if (!getRestaurantPosCapabilities(rest, isTrial, isExpired).canUsePosHub) return null;
  const pos = rest.posConfig || createDefaultPosConfig(rest.id);
  if (!pos.posEnabled || !pos.syncToggles.syncMenu) return null;

  const payload = {
    event: 'menu.sync',
    timestamp: new Date().toISOString(),
    restaurantId: rest.id,
    items: itemsSnapshot.map((it) => ({
      id: it.id,
      posExternalId: it.posExternalId || it.id,
      categoryId: it.categoryId,
      name: it.name,
      nameEn: it.nameEn,
      price: it.price,
      discountPercent: it.discountPercent,
      discountedPrice: it.discountedPrice,
      available: it.available,
      updatedAt: it.posUpdatedAt || it.createdAt,
    })),
  };
  const payloadStr = JSON.stringify(payload);
  const now = new Date().toISOString();

  if (pos.mode === 'local_bridge') {
    const log: PosSyncLog = {
      id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: rest.id,
      eventType: 'menu.sync',
      direction: 'outbound',
      status: 'pending',
      payloadSnapshot: payloadStr.slice(0, 4000),
      attempts: 1,
      createdAt: now,
      lastAttemptAt: now,
    };
    await mutateDb((draft) => appendPosLogToDraft(draft, log));
    return log;
  }

  if (pos.mode !== 'webhook_api' || !pos.webhookUrl?.trim()) return null;

  return sendSignedPosWebhook({
    rest,
    pos,
    eventType: 'menu.sync',
    payloadStr,
  });
}

export async function sendSignedPosWebhook(params: {
  rest: Restaurant;
  pos: PosConfig;
  eventType: PosSyncEventType;
  payloadStr: string;
  refId?: string;
  refNumber?: string;
  existingLogId?: string;
}): Promise<PosSyncLog> {
  const webhookUrl = (params.pos.webhookUrl || '').trim();
  const now = new Date().toISOString();
  let status: 'success' | 'failed' = 'failed';
  let httpStatus: number | undefined;
  let errorMessage: string | undefined;

  if (!isSafeExternalPosWebhookUrl(webhookUrl)) {
    errorMessage = 'عنوان Webhook URL غير صالح أو غير مسموح به أمنياً.';
  } else {
    const ts = String(Math.floor(Date.now() / 1000));
    const signature = computePosSignature(params.pos.secretKey, ts, params.payloadStr);
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-MenuPlus-Event': params.eventType,
          'X-MenuPlus-Restaurant-Id': params.rest.id,
          'X-MenuPlus-Timestamp': ts,
          'X-MenuPlus-API-Key': params.pos.apiKey,
          'X-MenuPlus-Signature': `sha256=${signature}`,
        },
        body: params.payloadStr,
        signal: AbortSignal.timeout(5500),
      });
      httpStatus = response.status;
      if (response.ok) {
        status = 'success';
      } else {
        errorMessage = `HTTP ${response.status}`;
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Network error';
    }
  }

  let savedLog!: PosSyncLog;
  await mutateDb((draft) => {
    const rDraft = draft.restaurants.find((r) => r.id === params.rest.id);
    if (rDraft?.posConfig && status === 'success') {
      rDraft.posConfig.lastSyncAt = now;
    }
    if (params.refId) {
      const oDraft = draft.orders.find((o) => o.id === params.refId);
      if (oDraft) {
        oDraft.posSyncStatus = status === 'success' ? 'synced' : 'failed';
      }
    }
    if (params.existingLogId && Array.isArray(draft.posLogs)) {
      const existing = draft.posLogs.find((lg) => lg.id === params.existingLogId);
      if (existing) {
        existing.status = status;
        existing.httpStatus = httpStatus;
        existing.errorMessage = errorMessage;
        existing.attempts = (existing.attempts || 1) + 1;
        existing.lastAttemptAt = now;
        if (status === 'success') existing.acknowledgedAt = now;
        savedLog = existing;
        return;
      }
    }
    savedLog = {
      id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: params.rest.id,
      eventType: params.eventType,
      direction: 'outbound',
      refId: params.refId,
      refNumber: params.refNumber,
      status,
      httpStatus,
      errorMessage,
      payloadSnapshot: params.payloadStr.slice(0, 12000),
      attempts: 1,
      createdAt: now,
      lastAttemptAt: now,
      acknowledgedAt: status === 'success' ? now : undefined,
    };
    appendPosLogToDraft(draft, savedLog);
  });

  return savedLog;
}

export function csvEscapeCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function parseCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

export function buildWindowsPosBridgeScript(params: {
  serverUrl: string;
  restaurantId: string;
  apiKey: string;
  secretKey: string;
  restaurantName: string;
}): string {
  const safeBase = params.serverUrl
    .trim()
    .replace(/^(https?:\/\/[^/]+)\1+/i, '$1')
    .replace(/\/+$/, '');
  const safeName =
    params.restaurantName.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || params.restaurantId || 'MenuPlus';
  const safeRestId = params.restaurantId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeApiKey = params.apiKey.replace(/[^\w.-]/g, '');
  const safeSecretKey = params.secretKey.replace(/[^\w.-]/g, '');

  // Self-contained .bat wrapping PowerShell 2-way POS bridge & multi-department Kitchen Print Agent (Windows 7/10/11)
  return `@echo off
chcp 65001 >nul
title Menu Plus Universal POS & Kitchen Print Bridge (${safeName})
setlocal enabledelayedexpansion
set "MP_SELF=%~f0"
set "MP_SERVER_URL=${safeBase}"
set "MP_REST_ID=${safeRestId}"
set "MP_API_KEY=${safeApiKey}"
set "MP_SECRET_KEY=${safeSecretKey}"
set "MP_INBOX=%~dp0MenuPlus-POS-Inbox"
set "MP_OUTBOX=%~dp0MenuPlus-POS-Outbox"
set "MP_OUTBOX_DONE=%~dp0MenuPlus-POS-Outbox\\processed"
set "MP_OUTBOX_FAIL=%~dp0MenuPlus-POS-Outbox\\failed"
if not exist "%MP_INBOX%" mkdir "%MP_INBOX%"
if not exist "%MP_OUTBOX%" mkdir "%MP_OUTBOX%"
if not exist "%MP_OUTBOX_DONE%" mkdir "%MP_OUTBOX_DONE%"
if not exist "%MP_OUTBOX_FAIL%" mkdir "%MP_OUTBOX_FAIL%"

echo ========================================================================
echo   MENU PLUS - LIVE 2-WAY POS & KITCHEN PRINT BRIDGE AGENT
echo   Restaurant:  ${safeName} (%MP_REST_ID%)
echo   Server:      %MP_SERVER_URL%
echo   Inbox Dir:   %MP_INBOX%   (Cloud -^> Local POS Events)
echo   Outbox Dir:  %MP_OUTBOX%  (Local POS JSON -^> Cloud Inbound)
echo ========================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "$raw = Get-Content -LiteralPath $env:MP_SELF -Encoding UTF8 -Raw; $marker = '#__POWERSHELL_START__'; $idx = $raw.IndexOf($marker); if ($idx -ge 0) { $sb = [scriptblock]::Create($raw.Substring($idx + $marker.Length)); & $sb }"
pause
exit /b

#__POWERSHELL_START__
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {}

Add-Type -ReferencedAssemblies @('System.Drawing') -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Printing;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

public class RawPrinterHelper {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct DOCINFO {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }

  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool OpenPrinter(string src, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] ref DOCINFO di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static bool SendBytesToPrinter(string printerName, byte[] bytes) {
    IntPtr hPrinter = IntPtr.Zero;
    DOCINFO di = new DOCINFO();
    di.pDocName = "MenuPlus Receipt";
    di.pDataType = "RAW";
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) return false;
    bool ok = false;
    if (StartDocPrinter(hPrinter, 1, ref di)) {
      if (StartPagePrinter(hPrinter)) {
        IntPtr pUnmanaged = Marshal.AllocCoTaskMem(bytes.Length);
        Marshal.Copy(bytes, 0, pUnmanaged, bytes.Length);
        int written = 0;
        ok = WritePrinter(hPrinter, pUnmanaged, bytes.Length, out written);
        Marshal.FreeCoTaskMem(pUnmanaged);
        EndPagePrinter(hPrinter);
      }
      EndDocPrinter(hPrinter);
    }
    ClosePrinter(hPrinter);
    return ok;
  }
}

public class MenuPlusPrinter {
  public static void PrintFormattedReceipt(string printerName, string receiptText, int paperMm, int copies) {
    string[] lines = (receiptText ?? "").Replace("\\r\\n", "\\n").Split('\\n');
    int safeCopies = Math.Max(1, Math.Min(5, copies));
    float widthPx = paperMm <= 60 ? 195f : 280f;

    PrintDocument doc = new PrintDocument();
    doc.DocumentName = "MenuPlus Kitchen / Cashier Ticket";
    if (!string.IsNullOrWhiteSpace(printerName)) {
      doc.PrinterSettings.PrinterName = printerName.Trim();
      if (!doc.PrinterSettings.IsValid) {
        doc.PrinterSettings = new PrinterSettings();
      }
    }
    doc.PrinterSettings.Copies = (short)safeCopies;
    doc.PrintController = new StandardPrintController();

    int lineIndex = 0;
    Font bodyFont = new Font("Tahoma", paperMm <= 60 ? 8.5f : 9.5f, FontStyle.Regular);
    Font boldFont = new Font("Tahoma", paperMm <= 60 ? 9f : 10.5f, FontStyle.Bold);
    Regex rtlRegex = new Regex("[\\u0600-\\u06FF]");

    doc.PrintPage += (sender, e) => {
      float y = 8f;
      float maxH = e.MarginBounds.Height > 100 ? (float)e.PageBounds.Height - 24f : 1100f;
      while (lineIndex < lines.Length) {
        string ln = lines[lineIndex] ?? "";
        bool isBold = ln.Contains("===") || ln.Contains("DEPT:") || ln.Contains("ORDER:") || ln.Contains("TOTAL:") || ln.Contains("CANCELLED") || lineIndex <= 2;
        Font f = isBold ? boldFont : bodyFont;
        StringFormat sf = new StringFormat();
        if (rtlRegex.IsMatch(ln)) {
          sf.FormatFlags = StringFormatFlags.DirectionRightToLeft;
        }
        SizeF sz = e.Graphics.MeasureString(ln.Length == 0 ? " " : ln, f, (int)widthPx, sf);
        if (y + sz.Height > maxH && y > 20f) {
          e.HasMorePages = true;
          return;
        }
        RectangleF rect = new RectangleF(4f, y, widthPx, sz.Height + 2f);
        e.Graphics.DrawString(ln, f, Brushes.Black, rect, sf);
        y += sz.Height + 2f;
        lineIndex++;
      }
      e.HasMorePages = false;
    };

    try {
      doc.Print();
    } finally {
      bodyFont.Dispose();
      boldFont.Dispose();
      doc.Dispose();
    }
  }
}
"@

function Send-LanTcpPrint([string]$ip, [int]$port, [string]$base64Payload, [int]$copies) {
  $bytes = [Convert]::FromBase64String($base64Payload)
  $safePort = if ($port -ge 1 -and $port -le 65535) { $port } else { 9100 }
  $safeCopies = [Math]::Max(1, [Math]::Min(5, $copies))
  for ($c = 0; $c -lt $safeCopies; $c++) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
      $iar = $client.BeginConnect($ip, $safePort, $null, $null)
      if (-not $iar.AsyncWaitHandle.WaitOne(4000, $false)) {
        throw "TCP timeout connecting to $ip:$safePort"
      }
      $client.EndConnect($iar)
      $stream = $client.GetStream()
      $stream.Write($bytes, 0, $bytes.Length)
      $stream.Flush()
      $stream.Close()
    } finally {
      $client.Close()
    }
  }
}

$server = $env:MP_SERVER_URL.TrimEnd('/')
$restId = $env:MP_REST_ID
$apiKey = $env:MP_API_KEY
$secret = $env:MP_SECRET_KEY
$inDir = $env:MP_INBOX
$outboxDir = $env:MP_OUTBOX
$doneDir = $env:MP_OUTBOX_DONE
$failDir = $env:MP_OUTBOX_FAIL

$readmePath = Join-Path $outboxDir 'README-POS-FORMAT.txt'
if (-not (Test-Path $readmePath)) {
@"
MENU PLUS 2-WAY WINDOWS POS BRIDGE
==================================
1) Outbox (POS -> Menu Plus): Drop .json files here with any of these events:
   - Create Order:  {"event":"order.create","externalOrderId":"POS-101","customerName":"Table 4","fulfillmentType":"dine_in","tableNumber":"04","notes":"Extra sauce","items":[{"name":"Grill","quantity":2,"unitPrice":35}]}
   - Update Order:  {"event":"order.update","orderNumber":"1042","notes":"No onions","items":[{"name":"Grill","quantity":3,"unitPrice":35}],"grandTotal":105,"status":"preparing"}
   - Change Status: {"event":"order.status","orderNumber":"1042","status":"ready"}
   - Cancel Order:  {"event":"order.cancel","orderNumber":"1042","cashierName":"Cashier"}
2) Inbox (Menu Plus -> POS): Live orders, edits, status updates & cancellations arrive automatically inside MenuPlus-POS-Inbox.
"@ | Set-Content -Path $readmePath -Encoding UTF8
}

Write-Host '[Bridge] 2-Way POS Sync & Multi-Department Kitchen Printing running every 4s...' -ForegroundColor Green
Write-Host '[Bridge] Endpoints: GET /api/pos/bridge/poll | POST /api/pos/inbound/'$restId -ForegroundColor DarkCyan
Write-Host '[Bridge] Drop local cashier JSON payloads into MenuPlus-POS-Outbox to push to Menu Plus.' -ForegroundColor Gray

while ($true) {
  $headers = @{ 'X-POS-API-Key' = $apiKey; 'X-POS-Secret' = $secret }

  # 1. Watch Outbox folder (Local POS JSON -> Menu Plus Inbound with automatic 1x retry)
  try {
    $outFiles = Get-ChildItem -Path $outboxDir -Filter '*.json' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime
    foreach ($f in $outFiles) {
      $uploaded = $false
      $lastErr = ''
      for ($try = 1; $try -le 2; $try++) {
        try {
          $jsonText = Get-Content -LiteralPath $f.FullName -Encoding UTF8 -Raw
          if ([string]::IsNullOrWhiteSpace($jsonText)) {
            throw 'Empty JSON file'
          }
          $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($jsonText)
          $res = Invoke-RestMethod -Uri ($server + '/api/pos/inbound/' + $restId) -Headers $headers -Method Post -ContentType 'application/json; charset=utf-8' -Body $bodyBytes -TimeoutSec 15
          $dest = Join-Path $doneDir ((Get-Date -Format 'yyyyMMdd_HHmmss_') + $f.Name)
          Move-Item -LiteralPath $f.FullName -Destination $dest -Force
          $ordRef = if ($res.order -and $res.order.orderNumber) { ' #' + $res.order.orderNumber } else { '' }
          Write-Host ('[POS -> Cloud] Synced ' + $f.Name + $ordRef + ' successfully.') -ForegroundColor Magenta
          $uploaded = $true
          break
        } catch {
          $lastErr = $_.Exception.Message
          if ($try -eq 1) { Start-Sleep -Seconds 2 }
        }
      }
      if (-not $uploaded) {
        $failDest = Join-Path $failDir ((Get-Date -Format 'yyyyMMdd_HHmmss_') + $f.Name)
        Move-Item -LiteralPath $f.FullName -Destination $failDest -Force
        Set-Content -Path ($failDest + '.err.txt') -Value $lastErr -Encoding UTF8
        Write-Host ('[POS -> Cloud] Failed ' + $f.Name + ' after retry: ' + $lastErr) -ForegroundColor Red
      }
    }
  } catch {}

  # 2. Poll Cloud POS Events & Department Print Jobs
  try {
    $resp = Invoke-RestMethod -Uri ($server + '/api/pos/bridge/poll') -Headers $headers -Method Get -TimeoutSec 12
    $ackLogIds = @()
    $ackPrintJobIds = @()

    if ($resp.events -and $resp.events.Count -gt 0) {
      foreach ($ev in $resp.events) {
        $safeEvType = ($ev.eventType -replace '[^a-zA-Z0-9._-]', '_')
        $file = Join-Path $inDir ($safeEvType + '_' + $ev.id + '.json')
        $ev | ConvertTo-Json -Depth 12 | Set-Content -Path $file -Encoding UTF8
        Write-Host ('[Cloud -> POS] Received ' + $ev.eventType + ' #' + $ev.refNumber + ' -> ' + $file) -ForegroundColor Cyan
        $ackLogIds += $ev.id
      }
    }

    if ($resp.printJobs -and $resp.printJobs.Count -gt 0) {
      foreach ($job in $resp.printJobs) {
        try {
          $paperMm = if ($job.paperWidth -eq '58mm') { 58 } else { 80 }
          $copies = if ($job.copies) { [int]$job.copies } else { 1 }
          $deptLabel = if ($job.departmentName) { $job.departmentName } else { 'Printer' }
          if ($job.ipAddress -and $job.ipAddress.Trim().Length -gt 0) {
            Send-LanTcpPrint -ip $job.ipAddress.Trim() -port ([int]$job.port) -base64Payload $job.escposBase64 -copies $copies
            Write-Host ('[Print LAN] Order #' + $job.orderNumber + ' | ' + $deptLabel + ' -> ' + $job.ipAddress + ':' + $job.port) -ForegroundColor Green
          } else {
            [MenuPlusPrinter]::PrintFormattedReceipt($job.printerName, $job.receiptText, $paperMm, $copies)
            Write-Host ('[Print Win] Order #' + $job.orderNumber + ' | ' + $deptLabel + ' -> ' + $job.printerName) -ForegroundColor Green
          }
          $ackPrintJobIds += $job.id
        } catch {
          Write-Host ('[Print Error] Order #' + $job.orderNumber + ' (' + $job.printerName + '): ' + $_.Exception.Message) -ForegroundColor Red
        }
      }
    }

    if ($ackLogIds.Count -gt 0 -or $ackPrintJobIds.Count -gt 0) {
      $ackObj = @{ logIds = $ackLogIds; printJobIds = $ackPrintJobIds }
      $ackJson = $ackObj | ConvertTo-Json -Depth 5
      $ackBytes = [System.Text.Encoding]::UTF8.GetBytes($ackJson)
      Invoke-RestMethod -Uri ($server + '/api/pos/bridge/ack') -Headers $headers -Method Post -ContentType 'application/json; charset=utf-8' -Body $ackBytes -TimeoutSec 12 | Out-Null
    }
  } catch {
    $msg = $_.Exception.Message
    if ($msg -match '403') {
      Write-Host '[Bridge] POS is disabled or subscription inactive. Enable POS & save Local Bridge mode in Dashboard.' -ForegroundColor Red
    } else {
      Write-Host ('[Bridge] Waiting / retry: ' + $msg) -ForegroundColor Yellow
    }
  }

  Start-Sleep -Seconds 4
}
`.replace(/\r?\n/g, '\r\n');
}

export function buildMenuCsv(items: MenuItem[], categories: MenuCategory[]): string {
  const catMap = new Map<string, MenuCategory>();
  for (const c of categories) catMap.set(c.id, c);
  const header = [
    'itemId',
    'posExternalId',
    'categoryName',
    'categoryNameEn',
    'name',
    'nameEn',
    'price',
    'discountPercent',
    'discountedPrice',
    'available',
  ];
  const rows = [header.join(',')];
  for (const it of items) {
    const cat = catMap.get(it.categoryId);
    rows.push(
      [
        it.id,
        it.posExternalId || it.id,
        cat?.name || '',
        cat?.nameEn || '',
        it.name,
        it.nameEn,
        it.price.toFixed(2),
        it.discountPercent,
        it.discountedPrice.toFixed(2),
        it.available ? 'true' : 'false',
      ]
        .map(csvEscapeCell)
        .join(',')
    );
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

export function buildOrdersCsv(restaurant: Restaurant, orders: CustomerOrder[]): string {
  const header = [
    'orderId',
    'orderNumber',
    'invoiceNumber',
    'status',
    'fulfillmentType',
    'tableNumber',
    'customerName',
    'customerPhone',
    'paymentMethod',
    'subtotal',
    'discount',
    'deliveryFee',
    'grandTotal',
    'currency',
    'taxNumber',
    'itemsSummary',
    'createdAt',
    'completedAt',
    'cancelledAt',
    'cancelledBy',
  ];
  const rows = [header.join(',')];
  for (const ord of orders) {
    const summary = ord.items
      .map((it) => `${it.quantity}x ${it.nameEn || it.name} (${it.lineTotal.toFixed(2)})`)
      .join(' | ');
    rows.push(
      [
        ord.id,
        ord.orderNumber,
        generateInvoiceNumber(restaurant, ord),
        ord.status,
        ord.fulfillmentType,
        ord.tableNumber || '',
        ord.customerName,
        ord.customerPhone,
        ord.paymentMethod || 'cash',
        ord.subtotal.toFixed(2),
        ord.totalDiscount.toFixed(2),
        ord.deliveryFee.toFixed(2),
        ord.grandTotal.toFixed(2),
        ord.currency || restaurant.currency,
        restaurant.taxNumber || '',
        summary,
        ord.createdAt,
        ord.completedAt || '',
        ord.cancelledAt || '',
        ord.cancelledByName || '',
      ]
        .map(csvEscapeCell)
        .join(',')
    );
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

export function normalizePosOrderStatus(raw: unknown): OrderStatus | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (
    s === 'pending' ||
    s === 'accepted' ||
    s === 'new' ||
    s === 'preparing' ||
    s === 'ready' ||
    s === 'out_for_delivery' ||
    s === 'completed' ||
    s === 'cancelled'
  ) {
    return s;
  }
  if (s === 'in_progress' || s === 'cooking') return 'preparing';
  if (s === 'done' || s === 'closed' || s === 'paid') return 'completed';
  if (s === 'canceled' || s === 'void') return 'cancelled';
  if (s === 'confirmed' || s === 'approved') return 'accepted';
  return null;
}
