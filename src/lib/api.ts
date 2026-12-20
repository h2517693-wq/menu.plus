import type {
  AccentTheme,
  AdminOverviewResponse,
  BillingCycle,
  BusinessActivityType,
  CloudPrintJob,
  CustomerOrder,
  CustomerReview,
  FoodFaqItem,
  FulfillmentType,
  KycVerificationStatus,
  KitchenDepartment,
  Language,
  MenuCategory,
  MenuItem,
  MerchantKycProfile,
  OrderAcceptanceMode,
  OrderNumberMode,
  OrderStatus,
  PaymentRecord,
  PlanId,
  PosConfig,
  PosConnectionMode,
  PosSyncLog,
  PosSyncToggles,
  PrinterConfig,
  PrinterPaperWidth,
  PromoCode,
  PublicPlatformConfig,
  PublicUser,
  ReservationStatus,
  Restaurant,
  RestaurantNotification,
  RestaurantSupervisor,
  RestaurantTable,
  RestaurantWaiter,
  RestaurantDriver,
  SupervisorPermissions,
  TableReservation,
  TableStatus,
  TableType,
} from '../types';

type FirebaseTokenGetter = () => Promise<string>;
type SessionRecoveryHandler = () => Promise<string | null>;

let firebaseTokenGetter: FirebaseTokenGetter | null = null;
let sessionRecoveryHandler: SessionRecoveryHandler | null = null;
let inFlightRecovery: Promise<string | null> | null = null;

export function registerFirebaseTokenGetter(fn: FirebaseTokenGetter | null) {
  firebaseTokenGetter = fn;
}

export function registerSessionRecoveryHandler(fn: SessionRecoveryHandler | null) {
  sessionRecoveryHandler = fn;
}

async function runCoalescedRecovery(): Promise<string | null> {
  if (!sessionRecoveryHandler) return null;
  if (!inFlightRecovery) {
    inFlightRecovery = sessionRecoveryHandler()
      .catch(() => null)
      .finally(() => {
        inFlightRecovery = null;
      });
  }
  return inFlightRecovery;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
  _retried = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
    if (firebaseTokenGetter && !url.startsWith('/api/admin/') && !headers.has('X-Firebase-Id-Token')) {
      const fbToken = await firebaseTokenGetter().catch(() => '');
      if (fbToken) {
        headers.set('X-Firebase-Id-Token', fbToken);
      }
    }
  }
  const res = await fetch(url, {
    ...options,
    cache: options.cache || 'no-store',
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    const canRecover =
      Boolean(token) &&
      !_retried &&
      Boolean(sessionRecoveryHandler) &&
      !url.startsWith('/api/admin/') &&
      !url.startsWith('/api/auth/firebase') &&
      (res.status === 401 ||
        (res.status === 404 &&
          typeof data.error === 'string' &&
          data.error.includes('الحساب غير موجود')));
    if (canRecover) {
      const recoveredToken = await runCoalescedRecovery();
      if (recoveredToken) {
        return apiRequest<T>(url, options, recoveredToken, true);
      }
    }
    const apiErr = new Error(data.error || 'حدث خطأ غير متوقع في الخادم.') as Error & {
      issue?: string;
      instrumentDeclined?: boolean;
    };
    const extraData = data as unknown as { issue?: string; instrumentDeclined?: boolean };
    if (extraData.issue) apiErr.issue = extraData.issue;
    if (extraData.instrumentDeclined) apiErr.instrumentDeclined = true;
    throw apiErr;
  }
  return data;
}

export function fetchPublicConfig(): Promise<PublicPlatformConfig> {
  return apiRequest<PublicPlatformConfig>('/api/public/config');
}

export function fetchPublicMenu(slug: string): Promise<{
  restaurant: Restaurant;
  categories: MenuCategory[];
  items: MenuItem[];
  tables: RestaurantTable[];
  reviews?: CustomerReview[];
  foodFaqs?: FoodFaqItem[];
  menuLimited?: boolean;
  hiddenCategoriesCount?: number;
  hiddenItemsCount?: number;
}> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}`);
}

export function submitPublicReview(
  slug: string,
  payload: { customerName: string; rating: number; comment: string }
): Promise<{ review: CustomerReview }> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/reviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitPublicFoodQuestion(
  slug: string,
  payload: { customerName: string; question: string }
): Promise<{ faqItem: FoodFaqItem }> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/questions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitCustomerOrder(
  slug: string,
  payload: {
    fulfillmentType: FulfillmentType;
    customerName: string;
    customerPhone: string;
    tableNumber?: string;
    deliveryLocation?: string;
    buildingName?: string;
    floorNumber?: string;
    apartmentNumber?: string;
    paymentMethod?: 'cash' | 'card_pos';
    deliveryLat?: number;
    deliveryLng?: number;
    deliveryNotes?: string;
    items: { itemId: string; quantity: number }[];
  }
): Promise<{ order: CustomerOrder }> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/orders`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface TrackingRestaurantMeta {
  name: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  locationLat?: number;
  locationLng?: number;
  googleMapsUrl: string;
}

export function fetchPublicOrderStatus(
  slug: string,
  orderId: string
): Promise<{
  id: string;
  orderNumber: string;
  status: OrderStatus;
  order: CustomerOrder;
  restaurantMeta: TrackingRestaurantMeta;
}> {
  return apiRequest(
    `/api/public/menu/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}`
  );
}

export function lookupPublicOrder(
  slug: string,
  orderNumber: string,
  phone: string
): Promise<{ order: CustomerOrder }> {
  const params = new URLSearchParams({
    orderNumber: orderNumber.trim(),
    phone: phone.trim(),
  });
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/orders-lookup?${params.toString()}`);
}

export interface DriverPortalRestaurantMeta {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  phone: string;
  address: string;
  locationLat: number | null;
  locationLng: number | null;
  googleMapsUrl: string;
  defaultDriverName?: string;
  defaultDriverPhone?: string;
  drivers?: Array<{ id: string; name: string; phone: string }>;
}

export function fetchDriverPortalOrders(slug: string): Promise<{
  restaurant: DriverPortalRestaurantMeta;
  orders: CustomerOrder[];
}> {
  return apiRequest(`/api/public/driver/${encodeURIComponent(slug)}/orders`);
}

export function pushDriverGpsLocation(
  slug: string,
  payload: {
    orderId?: string;
    driverName?: string;
    driverPhone?: string;
    lat: number;
    lng: number;
  }
): Promise<{ ok: boolean; updatedCount: number; lat: number; lng: number; updatedAt: string }> {
  return apiRequest(`/api/public/driver/${encodeURIComponent(slug)}/location`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateDriverOrderStatus(
  slug: string,
  orderId: string,
  payload: {
    status: 'out_for_delivery' | 'completed';
    driverName?: string;
    driverPhone?: string;
    lat?: number;
    lng?: number;
  }
): Promise<{ order: CustomerOrder }> {
  return apiRequest(
    `/api/public/driver/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function remindPublicOrder(
  slug: string,
  orderId: string,
  payload: { phone?: string; note?: string } = {}
): Promise<{ order: CustomerOrder; cooldownSeconds: number }> {
  return apiRequest(
    `/api/public/menu/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/remind`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function submitTableReservation(
  slug: string,
  payload: {
    tableId: string;
    customerName: string;
    customerPhone: string;
    date: string;
    time: string;
    endTime?: string;
    durationMinutes?: number;
    notes?: string;
  }
): Promise<{ reservation: TableReservation }> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/reservations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authRegister(payload: {
  name: string;
  email: string;
  password: string;
  restaurantName: string;
  businessType?: BusinessActivityType;
  phone?: string;
}): Promise<{ token: string; user: PublicUser; restaurant: Restaurant }> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authLogin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: PublicUser }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authSupervisorLogin(payload: {
  email: string;
  password: string;
  phone: string;
}): Promise<{ token: string; user: PublicUser }> {
  return apiRequest('/api/auth/supervisor-login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authGoogle(
  credential: string,
  extras?: {
    businessType?: BusinessActivityType;
    restaurantName?: string;
    phone?: string;
  }
): Promise<{ token: string; user: PublicUser; needsOnboarding?: boolean }> {
  return apiRequest('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential, ...(extras || {}) }),
  });
}

export function checkAuthEmail(
  email: string
): Promise<{ exists: boolean; providers: Array<'email' | 'google'> }> {
  return apiRequest('/api/auth/check-email', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function backupWorkspaceToCloud(
  token: string,
  firebaseIdToken: string
): Promise<{ ok: boolean }> {
  return apiRequest(
    '/api/workspace/cloud-backup',
    {
      method: 'POST',
      body: JSON.stringify({ firebaseIdToken }),
    },
    token
  );
}

export function authFirebase(payload: {
  idToken: string;
  flow?: 'login' | 'register';
  name?: string;
  restaurantName?: string;
  businessType?: BusinessActivityType;
  phone?: string;
}): Promise<{ token: string; user: PublicUser; needsOnboarding?: boolean }> {
  return apiRequest('/api/auth/firebase', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function completeAuthOnboarding(
  token: string,
  payload: {
    businessType: BusinessActivityType;
    restaurantName?: string;
    phone: string;
  }
): Promise<{ user: PublicUser; restaurant?: Restaurant | null }> {
  return apiRequest(
    '/api/auth/onboarding',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function fetchMyWorkspace(
  token: string,
  restaurantId?: string
): Promise<{
  user: PublicUser;
  restaurants: Restaurant[];
  activeRestaurant: Restaurant | null;
  isOwner?: boolean;
  categories: MenuCategory[];
  items: MenuItem[];
  payments: PaymentRecord[];
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  notifications: RestaurantNotification[];
  reviews?: CustomerReview[];
  foodFaqs?: FoodFaqItem[];
  supervisors?: RestaurantSupervisor[];
  supervisorPermissions?: SupervisorPermissions | null;
  waiters?: RestaurantWaiter[];
  drivers?: RestaurantDriver[];
  trialDaysRemaining?: number;
  isSubscriptionExpired?: boolean;
}> {
  const qs = restaurantId ? `?restaurantId=${encodeURIComponent(restaurantId)}` : '';
  return apiRequest(`/api/restaurant/my${qs}`, {}, token);
}

export function createRestaurant(
  token: string,
  payload: {
    name: string;
    nameEn?: string;
    currency?: string;
    whatsappNumber?: string;
    menuBgColor?: string;
    accentTheme?: AccentTheme;
    businessType?: BusinessActivityType;
  }
): Promise<{ restaurant: Restaurant }> {
  return apiRequest(
    '/api/restaurant',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateRestaurant(
  token: string,
  id: string,
  payload: Partial<{
    name: string;
    nameEn: string;
    businessType: BusinessActivityType;
    tagline: string;
    phone: string;
    whatsappNumber: string;
    email: string;
    taxNumber: string;
    currency: string;
    accentTheme: AccentTheme;
    menuBgColor: string;
    menuTextColor: string;
    menuPriceColor: string;
    menuDescColor: string;
    logoUrl: string;
    coverImageUrl: string;
    workingHours: string;
    aboutText: string;
    address: string;
    locationLat: number | null;
    locationLng: number | null;
    googleMapsUrl: string;
    defaultDriverName: string;
    defaultDriverPhone: string;
    allowDelivery: boolean;
    deliveryFee: number;
    freeDelivery: boolean;
    allowPickup: boolean;
    allowDineIn: boolean;
    allowCustomerReviews: boolean;
    allowFoodQuestions: boolean;
    orderAcceptanceMode: OrderAcceptanceMode;
    orderNumberMode: OrderNumberMode;
    printerConfig: PrinterConfig;
    printers: PrinterConfig[];
    kitchenDepartments: KitchenDepartment[];
    syncCategoryLinks: boolean;
    orderCancellationCode: string;
    socialLinks: {
      telegram?: string;
      facebook?: string;
      instagram?: string;
      tiktok?: string;
      x?: string;
      snapchat?: string;
    };
  }>
): Promise<{ restaurant: Restaurant }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateRestaurantReview(
  token: string,
  restaurantId: string,
  reviewId: string,
  payload: { ownerReply?: string; visible?: boolean }
): Promise<{ review: CustomerReview }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteRestaurantReview(
  token: string,
  restaurantId: string,
  reviewId: string
): Promise<{ ok: boolean }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/reviews/${encodeURIComponent(reviewId)}`,
    { method: 'DELETE' },
    token
  );
}

export function createRestaurantFaq(
  token: string,
  restaurantId: string,
  payload: { question: string; answer: string }
): Promise<{ faqItem: FoodFaqItem }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/faqs`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateRestaurantFaq(
  token: string,
  restaurantId: string,
  faqId: string,
  payload: { question?: string; answer?: string; visible?: boolean }
): Promise<{ faqItem: FoodFaqItem }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/faqs/${encodeURIComponent(faqId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteRestaurantFaq(
  token: string,
  restaurantId: string,
  faqId: string
): Promise<{ ok: boolean }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/faqs/${encodeURIComponent(faqId)}`,
    { method: 'DELETE' },
    token
  );
}

export function changeOrderCancellationCode(
  token: string,
  restaurantId: string,
  oldCode: string,
  newCode: string
): Promise<{ restaurant: Restaurant }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/change-cancel-code`,
    {
      method: 'POST',
      body: JSON.stringify({ oldCode, newCode }),
    },
    token
  );
}

export function createCategory(
  token: string,
  payload: {
    restaurantId: string;
    name: string;
    nameEn?: string;
    kitchenDepartmentId?: string | null;
    sortOrder?: number;
  }
): Promise<{ category: MenuCategory; categories?: MenuCategory[] }> {
  return apiRequest(
    '/api/categories',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateCategory(
  token: string,
  id: string,
  payload: { name?: string; nameEn?: string; kitchenDepartmentId?: string | null; sortOrder?: number }
): Promise<{ category: MenuCategory; categories?: MenuCategory[] }> {
  return apiRequest(
    `/api/categories/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function reorderCategories(
  token: string,
  restaurantId: string,
  orderedIds: string[]
): Promise<{ categories: MenuCategory[] }> {
  return apiRequest(
    '/api/categories/reorder',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId, orderedIds }),
    },
    token
  );
}

export function deleteCategory(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function uploadMediaImages(
  token: string,
  images: string[],
  restaurantId?: string
): Promise<{ urls: string[]; mediaIds: string[] }> {
  return apiRequest(
    '/api/media/upload',
    {
      method: 'POST',
      body: JSON.stringify({ images, ...(restaurantId ? { restaurantId } : {}) }),
    },
    token
  );
}

export function createItem(
  token: string,
  payload: {
    restaurantId: string;
    categoryId: string;
    name: string;
    nameEn?: string;
    description: string;
    descriptionEn?: string;
    price: number;
    discountPercent: number;
    imageUrl: string;
    imageUrls?: string[];
    available: boolean;
    featured: boolean;
    spicy: boolean;
    vegetarian: boolean;
    isNew: boolean;
    calories?: number | null;
    cookingMethod?: string;
    cookingMethodEn?: string;
    kitchenDepartmentId?: string | null;
    sortOrder?: number;
  }
): Promise<{ item: MenuItem; items?: MenuItem[] }> {
  return apiRequest(
    '/api/items',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function reorderItems(
  token: string,
  restaurantId: string,
  categoryId: string,
  orderedIds: string[]
): Promise<{ items: MenuItem[] }> {
  return apiRequest(
    '/api/items/reorder',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId, categoryId, orderedIds }),
    },
    token
  );
}

export function updateItem(
  token: string,
  id: string,
  payload: Partial<{
    categoryId: string;
    name: string;
    nameEn: string;
    description: string;
    descriptionEn: string;
    price: number;
    discountPercent: number;
    imageUrl: string;
    imageUrls?: string[];
    available: boolean;
    featured: boolean;
    spicy: boolean;
    vegetarian: boolean;
    isNew: boolean;
    calories: number | null;
    cookingMethod: string;
    cookingMethodEn: string;
    kitchenDepartmentId?: string | null;
    sortOrder?: number;
  }>
): Promise<{ item: MenuItem; items?: MenuItem[] }> {
  return apiRequest(
    `/api/items/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteItem(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function createTable(
  token: string,
  payload: {
    restaurantId: string;
    tableNumber: string;
    chairs: number;
    tableType: TableType;
    shape?: 'rectangle' | 'circle';
    posX?: number;
    posY?: number;
    notes?: string;
    imageUrl?: string;
  }
): Promise<{ table: RestaurantTable }> {
  return apiRequest(
    '/api/tables',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateTable(
  token: string,
  id: string,
  payload: Partial<{
    tableNumber: string;
    chairs: number;
    tableType: TableType;
    shape: 'rectangle' | 'circle';
    posX: number;
    posY: number;
    status: TableStatus;
    manualOccupied: boolean;
    occupiedAt: string | null;
    currentOrderIds: string[];
    notes: string;
    imageUrl: string;
  }>
): Promise<{ table: RestaurantTable }> {
  return apiRequest(
    `/api/tables/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function saveFloorPlanLayout(
  token: string,
  restaurantId: string,
  positions: Array<{ id: string; posX: number; posY: number; shape?: 'rectangle' | 'circle' }>
): Promise<{ tables: RestaurantTable[] }> {
  return apiRequest(
    '/api/tables/layout',
    {
      method: 'PATCH',
      body: JSON.stringify({ restaurantId, positions }),
    },
    token
  );
}

export function deleteTable(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/tables/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function releaseTableEarly(token: string, id: string): Promise<{ table: RestaurantTable }> {
  return apiRequest(`/api/tables/${encodeURIComponent(id)}/release`, { method: 'POST' }, token);
}

export function testNetworkPrinter(
  token: string,
  payload: { restaurantId?: string; ipAddress: string; port: number }
): Promise<{ ok: boolean; ip: string; port: number; latencyMs: number; reason?: string }> {
  return apiRequest(
    '/api/printers/tcp-test',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function printNetworkEscPos(
  token: string,
  payload: { restaurantId?: string; ipAddress: string; port: number; escposBase64: string }
): Promise<{ ok: boolean; ip: string; port: number; bytes?: number }> {
  return apiRequest(
    '/api/printers/tcp-print',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function generatePrinterPairingToken(
  token: string,
  restaurantId: string,
  rotate = false
): Promise<{ pairingToken: string }> {
  return apiRequest(
    '/api/printers/pairing-token',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId, rotate }),
    },
    token
  );
}

export function queueCloudPrintJob(
  token: string,
  payload: {
    restaurantId: string;
    printerId?: string;
    printerName?: string;
    departmentId?: string;
    departmentName?: string;
    ticketMode?: 'customer' | 'kitchen';
    isCashier?: boolean;
    escposIsRaster?: boolean;
    ipAddress?: string;
    port?: number;
    paperWidth?: PrinterPaperWidth;
    copies?: number;
    orderId?: string;
    orderNumber?: string;
    receiptText?: string;
    escposBase64?: string;
    departmentItems?: CloudPrintJob['departmentItems'];
    orderMeta?: CloudPrintJob['orderMeta'];
    idempotencyKey?: string;
    allowDuplicate?: boolean;
  }
): Promise<{ job: CloudPrintJob; deduplicated?: boolean }> {
  return apiRequest(
    '/api/printers/queue',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function pollPrinterBridge(pairingToken: string): Promise<{
  restaurant: Pick<Restaurant, 'id' | 'name' | 'nameEn' | 'currency'>;
  printers: PrinterConfig[];
  kitchenDepartments?: KitchenDepartment[];
  jobs: CloudPrintJob[];
  recentJobs: CloudPrintJob[];
  serverTime: string;
}> {
  return apiRequest(`/api/printers/bridge/poll?token=${encodeURIComponent(pairingToken)}`);
}

export function ackPrinterBridgeJob(
  pairingToken: string,
  jobId: string,
  extras?: { status?: 'sent' | 'printed' | 'failed'; errorReason?: string; target?: string }
): Promise<{ ok: boolean; jobId: string; status?: string }> {
  return apiRequest('/api/printers/bridge/ack', {
    method: 'POST',
    body: JSON.stringify({ token: pairingToken, jobId, ...extras }),
  });
}

export function listPrintJobs(
  token: string,
  restaurantId: string
): Promise<{ jobs: CloudPrintJob[] }> {
  return apiRequest(
    `/api/printers/jobs?restaurantId=${encodeURIComponent(restaurantId)}`,
    {},
    token
  );
}

export function reprintPrintJob(
  token: string,
  jobId: string
): Promise<{ ok: boolean; job: CloudPrintJob }> {
  return apiRequest(
    `/api/printers/jobs/${encodeURIComponent(jobId)}/reprint`,
    { method: 'POST' },
    token
  );
}

export function queueOrderDepartmentPrint(
  token: string,
  orderId: string,
  payload: { mode: 'all' | 'cashier' | 'kitchen_only' | 'department' | 'reprint'; departmentId?: string; lang?: Language }
): Promise<{ ok: boolean; queuedCount: number; jobs: CloudPrintJob[]; message?: string }> {
  return apiRequest(
    `/api/orders/${encodeURIComponent(orderId)}/print-departments`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateOrderStatus(
  token: string,
  id: string,
  status: OrderStatus,
  extras?: {
    driverName?: string;
    driverPhone?: string;
    estimatedMinutes?: number;
    cancellationCode?: string;
    cancelledByName?: string;
    cancelledByRole?: 'owner' | 'supervisor';
  }
): Promise<{ order: CustomerOrder; cashierJobQueued?: boolean; cashierPrintJobId?: string }> {
  return apiRequest(
    `/api/orders/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(extras || {}) }),
    },
    token
  );
}

export function updateOrderTracking(
  token: string,
  id: string,
  payload: {
    status?: OrderStatus;
    driverName?: string;
    driverPhone?: string;
    estimatedMinutes?: number;
    cancellationCode?: string;
    cancelledByName?: string;
    cancelledByRole?: 'owner' | 'supervisor';
  }
): Promise<{ order: CustomerOrder }> {
  return apiRequest(
    `/api/orders/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateReservationStatus(
  token: string,
  id: string,
  status: ReservationStatus,
  cancelReason?: string
): Promise<{ reservation: TableReservation }> {
  return apiRequest(
    `/api/reservations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(cancelReason ? { cancelReason } : {}) }),
    },
    token
  );
}

export function inviteSupervisor(
  token: string,
  payload: {
    restaurantId: string;
    name: string;
    email: string;
    phone: string;
    password: string;
    permissions: SupervisorPermissions;
  }
): Promise<{ supervisor: RestaurantSupervisor }> {
  return apiRequest(
    '/api/supervisors',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function updateSupervisor(
  token: string,
  id: string,
  payload: {
    name?: string;
    phone?: string;
    password?: string;
    permissions?: SupervisorPermissions;
  }
): Promise<{ supervisor: RestaurantSupervisor }> {
  return apiRequest(
    `/api/supervisors/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function removeSupervisor(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/supervisors/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function acceptSupervisorInvite(
  token: string,
  inviteCode?: string
): Promise<{ supervisor: RestaurantSupervisor }> {
  return apiRequest(
    '/api/supervisors/accept-invite',
    {
      method: 'POST',
      body: JSON.stringify({ inviteCode: inviteCode || '' }),
    },
    token
  );
}

export function createWaiter(
  token: string,
  payload: { restaurantId: string; name: string; phone: string }
): Promise<{ waiter: RestaurantWaiter }> {
  return apiRequest(
    '/api/waiters',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteWaiter(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/waiters/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function createDriver(
  token: string,
  payload: { restaurantId: string; name: string; phone: string }
): Promise<{ driver: RestaurantDriver }> {
  return apiRequest(
    '/api/drivers',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteDriver(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/drivers/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function markNotificationsRead(token: string, restaurantId: string): Promise<{ ok: boolean }> {
  return apiRequest(
    '/api/notifications/mark-read',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId }),
    },
    token
  );
}

export function deleteNotification(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function clearAllNotifications(token: string, restaurantId: string): Promise<{ cleared: boolean }> {
  return apiRequest(
    `/api/notifications?restaurantId=${encodeURIComponent(restaurantId)}`,
    { method: 'DELETE' },
    token
  );
}

export function validatePayPalPromo(
  token: string,
  payload: {
    planId: PlanId;
    billingCycle: BillingCycle;
    promoCode: string;
  }
): Promise<{
  valid: boolean;
  code: string;
  discountPercent: number;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  note?: string;
}> {
  return apiRequest(
    '/api/paypal/validate-promo',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function createPayPalOrder(
  token: string,
  payload: {
    restaurantId: string;
    planId: PlanId;
    billingCycle: BillingCycle;
    promoCode?: string;
    inlineSdk?: boolean;
    returnUrl?: string;
    cancelUrl?: string;
  }
): Promise<{
  orderId: string;
  approvalUrl: string | null;
  amount: number;
  originalAmount?: number;
  discountPercent?: number;
  promoCode?: string | null;
  mode: 'sandbox' | 'live';
}> {
  return apiRequest(
    '/api/paypal/create-order',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function capturePayPalOrder(
  token: string,
  payload: {
    orderId: string;
    restaurantId: string;
    planId: PlanId;
    billingCycle: BillingCycle;
    promoCode?: string;
  }
): Promise<{ restaurant: Restaurant; payment: PaymentRecord }> {
  return apiRequest(
    '/api/paypal/capture-order',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function adminClaim(passcode: string): Promise<{ token: string }> {
  return apiRequest('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export function adminLogin(passcode: string): Promise<{ token: string }> {
  return apiRequest('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export function adminChangePasscode(
  oldPasscode: string,
  newPasscode: string
): Promise<{ ok: boolean; token: string }> {
  return apiRequest('/api/admin/change-passcode', {
    method: 'POST',
    body: JSON.stringify({ oldPasscode, newPasscode }),
  });
}

export function checkPayPalStatus(): Promise<{
  configured: boolean;
  mode: 'sandbox' | 'live';
  verified: boolean;
}> {
  return apiRequest('/api/paypal/status');
}

export function updateAdminSettings(
  adminToken: string,
  payload: {
    whatsappChannelUrl?: string;
    supportWhatsAppNumber?: string;
    instagramUrl?: string;
    facebookUrl?: string;
    tiktokUrl?: string;
    paypalMode?: 'sandbox' | 'live';
    paypalDetached?: boolean;
    mapsDetached?: boolean;
    orderCancellationCode?: string;
  }
): Promise<{
  updatedAt: string;
  supportWhatsAppNumber?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  orderCancellationCode?: string;
  paypalDetached?: boolean;
  mapsDetached?: boolean;
}> {
  return apiRequest(
    '/api/admin/settings',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function fetchAdminOverview(adminToken: string): Promise<AdminOverviewResponse> {
  return apiRequest('/api/admin/overview', {}, adminToken);
}

export function adminRecoverPayment(
  adminToken: string,
  payload: {
    mode: 'verify_paypal' | 'manual_ledger';
    paypalOrderId?: string;
    restaurantId?: string;
    planId?: PlanId;
    billingCycle?: BillingCycle;
    amount?: number;
    createdAt?: string;
  }
): Promise<{ payment: import('../types').PaymentRecord }> {
  return apiRequest(
    '/api/admin/payments/recover',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function adminUpdateRestaurant(
  adminToken: string,
  restaurantId: string,
  payload: {
    planId?: PlanId;
    subscriptionStatus?: 'active' | 'trial' | 'expired';
    extendDays?: number;
  }
): Promise<{ restaurant: Restaurant }> {
  return apiRequest(
    `/api/admin/restaurants/${encodeURIComponent(restaurantId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function adminCreatePromoCode(
  adminToken: string,
  payload: {
    code: string;
    discountPercent: number;
    note?: string;
    maxUses?: number | null;
    expiresAt?: string | null;
    active?: boolean;
  }
): Promise<{ promoCode: PromoCode; promoCodes: PromoCode[] }> {
  return apiRequest(
    '/api/admin/promo-codes',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function adminUpdatePromoCode(
  adminToken: string,
  id: string,
  payload: {
    active?: boolean;
    discountPercent?: number;
    note?: string;
    maxUses?: number | null;
    expiresAt?: string | null;
  }
): Promise<{ promoCode: PromoCode; promoCodes: PromoCode[] }> {
  return apiRequest(
    `/api/admin/promo-codes/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function adminDeletePromoCode(
  adminToken: string,
  id: string
): Promise<{ ok: boolean; promoCodes: PromoCode[] }> {
  return apiRequest(
    `/api/admin/promo-codes/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    adminToken
  );
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number,
  lang: 'ar' | 'en'
): Promise<{ address: string; source: string }> {
  const res = await fetch(
    `/api/public/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(
      lng
    )}&lang=${encodeURIComponent(lang)}`
  );
  const data = (await res.json().catch(() => ({}))) as {
    address?: string;
    source?: string;
    quotaExceeded?: boolean;
    error?: { status?: string } | string;
  };
  if (
    res.status === 429 ||
    data.quotaExceeded ||
    (typeof data.error === 'object' && data.error?.status === 'RESOURCE_EXHAUSTED')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  if (!res.ok) {
    return { address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, source: 'coords' };
  }
  return {
    address: data.address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    source: data.source || 'proxy',
  };
}

export async function searchAddressSuggestions(
  query: string,
  lang: 'ar' | 'en'
): Promise<Array<{ lat: number; lng: number; address: string }>> {
  const res = await fetch(
    `/api/public/maps/geocode-text?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`
  );
  const data = (await res.json().catch(() => ({}))) as {
    lat?: number;
    lng?: number;
    address?: string;
    suggestions?: Array<{ lat?: number; lng?: number; address?: string }>;
    quotaExceeded?: boolean;
    error?: { status?: string } | string;
  };
  if (
    res.status === 429 ||
    data.quotaExceeded ||
    (typeof data.error === 'object' && data.error?.status === 'RESOURCE_EXHAUSTED')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return [];
  }
  if (!res.ok) return [];
  if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
    return data.suggestions
      .filter(
        (s): s is { lat: number; lng: number; address?: string } =>
          typeof s.lat === 'number' && typeof s.lng === 'number'
      )
      .map((s) => ({
        lat: s.lat,
        lng: s.lng,
        address: s.address || query,
      }));
  }
  if (typeof data.lat === 'number' && typeof data.lng === 'number') {
    return [{ lat: data.lat, lng: data.lng, address: data.address || query }];
  }
  return [];
}

export async function searchAddressText(
  query: string,
  lang: 'ar' | 'en'
): Promise<{ lat: number; lng: number; address: string } | null> {
  const list = await searchAddressSuggestions(query, lang);
  return list[0] || null;
}

export async function ipLocateFallback(lang: 'ar' | 'en'): Promise<{
  lat: number;
  lng: number;
  address: string;
  approximate: boolean;
} | null> {
  // Prefer direct browser lookup so we get the user's real IP rather than the server's data center IP
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const directRes = await fetch('https://ipwho.is/', { signal: controller.signal });
    window.clearTimeout(timer);
    if (directRes.ok) {
      const d = (await directRes.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
        country?: string;
      };
      if (d.success && typeof d.latitude === 'number' && typeof d.longitude === 'number') {
        const area = [d.city, d.region, d.country].filter(Boolean).join('، ');
        return {
          lat: d.latitude,
          lng: d.longitude,
          address: area || (lang === 'en' ? 'Approximate area' : 'منطقتك التقريبية'),
          approximate: true,
        };
      }
    }
  } catch {
    // Fall through to server public-IP-only proxy
  }

  try {
    const res = await fetch(`/api/public/maps/ip-locate?lang=${encodeURIComponent(lang)}`);
    if (res.ok) {
      const data = (await res.json()) as {
        available?: boolean;
        lat?: number;
        lng?: number;
        address?: string;
        approximate?: boolean;
      };
      if (
        data.available !== false &&
        typeof data.lat === 'number' &&
        typeof data.lng === 'number'
      ) {
        return {
          lat: data.lat,
          lng: data.lng,
          address: data.address || (lang === 'en' ? 'Approximate area' : 'منطقتك التقريبية'),
          approximate: Boolean(data.approximate ?? true),
        };
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function askMinePlusAssistant(payload: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  lang: 'ar' | 'en';
  context: {
    surface: 'landing' | 'dashboard';
    restaurantName?: string;
  };
}): Promise<{
  reply: string;
  suggestedTab: string;
  suggestedSettingsSection: string;
}> {
  return apiRequest('/api/assistant/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateRestaurantKyc(
  token: string,
  restaurantId: string,
  payload: MerchantKycProfile
): Promise<{ restaurant: Restaurant; kycProfile: MerchantKycProfile }> {
  return apiRequest(
    `/api/restaurant/${encodeURIComponent(restaurantId)}/kyc`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function adminUpdateRestaurantKyc(
  adminToken: string,
  restaurantId: string,
  payload: { verificationStatus: KycVerificationStatus; adminNote?: string }
): Promise<{ restaurant: Restaurant; kycProfile: MerchantKycProfile }> {
  return apiRequest(
    `/api/admin/restaurants/${encodeURIComponent(restaurantId)}/kyc`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export interface PosOverviewResponse {
  posConfig: PosConfig;
  inboundWebhookUrl: string;
  baseApiUrl: string;
  capabilities: {
    canUsePosHub: boolean;
    canUseWebhookApi: boolean;
    canUseLocalBridge: boolean;
    canUseFileSync: boolean;
  };
  logs: PosSyncLog[];
}

export function fetchPosOverview(
  token: string,
  restaurantId: string
): Promise<PosOverviewResponse> {
  return apiRequest(
    `/api/pos/overview?restaurantId=${encodeURIComponent(restaurantId)}`,
    {},
    token
  );
}

export function updatePosConfig(
  token: string,
  payload: {
    restaurantId: string;
    posEnabled?: boolean;
    mode?: PosConnectionMode;
    webhookUrl?: string;
    syncToggles?: Partial<PosSyncToggles>;
  }
): Promise<{ posConfig: PosConfig }> {
  return apiRequest(
    '/api/pos/config',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function regeneratePosKeys(
  token: string,
  restaurantId: string
): Promise<{ posConfig: PosConfig }> {
  return apiRequest(
    '/api/pos/keys/regenerate',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId }),
    },
    token
  );
}

export function testPosWebhook(
  token: string,
  restaurantId: string,
  webhookUrl?: string
): Promise<{ log: PosSyncLog; ok: boolean }> {
  return apiRequest(
    '/api/pos/test-webhook',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId, webhookUrl }),
    },
    token
  );
}

export function pushPosMenu(
  token: string,
  restaurantId: string
): Promise<{ log: PosSyncLog | null; count: number }> {
  return apiRequest(
    '/api/pos/menu/push',
    {
      method: 'POST',
      body: JSON.stringify({ restaurantId }),
    },
    token
  );
}

export function retryPosSyncLog(
  token: string,
  logId: string
): Promise<{ log: PosSyncLog; ok: boolean }> {
  return apiRequest(
    `/api/pos/logs/${encodeURIComponent(logId)}/retry`,
    {
      method: 'POST',
    },
    token
  );
}

export function importPosData(
  token: string,
  payload: {
    restaurantId: string;
    type: 'menu' | 'orders';
    csvText?: string;
    items?: Array<Record<string, unknown>>;
  }
): Promise<{ ok: boolean; updatedCount: number; skippedLocked: number }> {
  return apiRequest(
    '/api/pos/import',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

async function authenticatedDownload(token: string, url: string, fallbackName: string): Promise<void> {
  const headers = new Headers();
  headers.set('Authorization', `Bearer ${token}`);
  if (firebaseTokenGetter) {
    const fbToken = await firebaseTokenGetter().catch(() => '');
    if (fbToken) headers.set('X-Firebase-Id-Token', fbToken);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'تعذر تنزيل الملف.');
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/i.exec(disp);
  const filename = match?.[1] || fallbackName;
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
}

export function downloadPosExport(
  token: string,
  restaurantId: string,
  type: 'menu' | 'orders' | 'invoices' | 'cancellations',
  format: 'csv' | 'json'
): Promise<void> {
  const url = `/api/pos/export?restaurantId=${encodeURIComponent(
    restaurantId
  )}&type=${encodeURIComponent(type)}&format=${encodeURIComponent(format)}`;
  return authenticatedDownload(token, url, `menuplus-${type}.${format}`);
}

export function downloadPosBridgeScript(
  token: string,
  restaurantId: string
): Promise<void> {
  const url = `/api/pos/bridge-script?restaurantId=${encodeURIComponent(restaurantId)}`;
  return authenticatedDownload(token, url, 'MenuPlus-POS-Bridge.bat');
}
