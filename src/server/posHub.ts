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
  if (isExpired) {
    return {
      canUsePosHub: false,
      canUseWebhookApi: false,
      canUseLocalBridge: false,
      canUseFileSync: false,
    };
  }
  if (isTrial || rest.planId === 'pro' || rest.planId === 'enterprise') {
    return {
      canUsePosHub: true,
      canUseWebhookApi: true,
      canUseLocalBridge: true,
      canUseFileSync: true,
    };
  }
  // Starter plan supports File Sync (CSV/JSON) + Local Windows Bridge
  return {
    canUsePosHub: true,
    canUseWebhookApi: false,
    canUseLocalBridge: true,
    canUseFileSync: true,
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
  return {
    event: eventType,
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
              notes: order.deliveryNotes || '',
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
        name: it.name,
        nameEn: it.nameEn,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent,
        finalUnitPrice: it.finalUnitPrice,
        lineTotal: it.lineTotal,
      })),
      subtotal: order.subtotal,
      totalDiscount: order.totalDiscount,
      deliveryFee: order.deliveryFee,
      grandTotal: order.grandTotal,
      currency: order.currency,
      createdAt: order.createdAt,
      acceptedAt: order.acceptedAt || null,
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
    direction: 'inbound' | 'export' | 'import';
    refId?: string;
    refNumber?: string;
    status?: 'success' | 'failed';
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
    errorMessage: params.errorMessage,
    payloadSnapshot: params.payloadSnapshot ? params.payloadSnapshot.slice(0, 2000) : undefined,
    attempts: 1,
    createdAt: now,
    lastAttemptAt: now,
  };
  appendPosLogToDraft(draft, log);
  const rest = draft.restaurants.find((r) => r.id === params.restaurantId);
  if (rest?.posConfig) {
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
  const pos: PosConfig = rest.posConfig || createDefaultPosConfig(rest.id);
  if (!pos.posEnabled) return null;

  const toggles = pos.syncToggles;
  if (params.eventType === 'order.created' || params.eventType === 'order.confirmed') {
    if (!toggles.syncNewOrders) return null;
  } else if (params.eventType === 'order.status' || params.eventType === 'order.cancelled') {
    if (!toggles.syncOrderStatusAndCancel) return null;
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
      payloadSnapshot: payloadStr.slice(0, 4000),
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
    if (!params.forceLogEvenWithoutUrl) return null;
    const log: PosSyncLog = {
      id: `poslog_${crypto.randomUUID().slice(0, 10)}`,
      restaurantId: rest.id,
      eventType: params.eventType,
      direction: 'outbound',
      refId: params.order.id,
      refNumber: params.order.orderNumber,
      status: 'failed',
      errorMessage: 'لم يتم تعيين رابط Webhook URL الخارجي لنظام الـ POS.',
      payloadSnapshot: payloadStr.slice(0, 4000),
      attempts: 1,
      createdAt: now,
      lastAttemptAt: now,
    };
    await mutateDb((draft) => {
      appendPosLogToDraft(draft, log);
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
      payloadSnapshot: params.payloadStr.slice(0, 4000),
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
  // Self-contained .bat wrapping PowerShell local POS bridge agent (zero external dependencies on Windows 7/10/11)
  return `@echo off
chcp 65001 >nul
title Menu Plus Universal POS Local Bridge (${safeName})
setlocal enabledelayedexpansion
set "MP_SERVER_URL=${safeBase}"
set "MP_REST_ID=${safeRestId}"
set "MP_API_KEY=${safeApiKey}"
set "MP_SECRET_KEY=${safeSecretKey}"
set "MP_OUTBOX=%~dp0MenuPlus-POS-Inbox"
if not exist "%MP_OUTBOX%" mkdir "%MP_OUTBOX%"

echo ==============================================================
echo   MENU PLUS - LOCAL POS BRIDGE AGENT
echo   Restaurant: ${safeName} (%MP_REST_ID%)
echo   Server:     %MP_SERVER_URL%
echo   Inbox Dir:  %MP_OUTBOX%
echo ==============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}; " ^
  "$server=$env:MP_SERVER_URL.TrimEnd('/'); $apiKey=$env:MP_API_KEY; $secret=$env:MP_SECRET_KEY; $outDir=$env:MP_OUTBOX; " ^
  "Write-Host '[Bridge] Polling every 5 seconds... Keep this window open on the cashier PC.' -ForegroundColor Green; " ^
  "while ($true) { " ^
  "  try { " ^
  "    $headers = @{ 'X-POS-API-Key' = $apiKey; 'X-POS-Secret' = $secret }; " ^
  "    $resp = Invoke-RestMethod -Uri ($server + '/api/pos/bridge/poll') -Headers $headers -Method Get -TimeoutSec 12; " ^
  "    if ($resp.events -and $resp.events.Count -gt 0) { " ^
  "      $ackIds = @(); " ^
  "      foreach ($ev in $resp.events) { " ^
  "        $safeEvType = ($ev.eventType -replace '[^a-zA-Z0-9._-]','_'); " ^
  "        $file = Join-Path $outDir ($safeEvType + '_' + $ev.id + '.json'); " ^
  "        $ev | ConvertTo-Json -Depth 12 | Set-Content -Path $file -Encoding UTF8; " ^
  "        Write-Host ('[Bridge] Received ' + $ev.eventType + ' #' + $ev.refNumber + ' -> ' + $file) -ForegroundColor Cyan; " ^
  "        $ackIds += $ev.id; " ^
  "      } " ^
  "      $ackBody = @{ logIds = $ackIds } | ConvertTo-Json; " ^
  "      Invoke-RestMethod -Uri ($server + '/api/pos/bridge/ack') -Headers $headers -Method Post -ContentType 'application/json' -Body $ackBody -TimeoutSec 12 | Out-Null; " ^
  "    } " ^
  "  } catch { " ^
  "    $msg = $_.Exception.Message; " ^
  "    if ($msg -match '403') { Write-Host '[Bridge] POS is disabled or subscription inactive. Enable POS & save Local Bridge mode in Dashboard.' -ForegroundColor Red; } " ^
  "    else { Write-Host ('[Bridge] Waiting / retry: ' + $msg) -ForegroundColor Yellow; } " ^
  "  } " ^
  "  Start-Sleep -Seconds 5; " ^
  "}"
pause
`;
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
