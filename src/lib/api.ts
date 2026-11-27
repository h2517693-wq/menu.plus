import type {
  AccentTheme,
  AdminOverviewResponse,
  BillingCycle,
  CustomerOrder,
  FulfillmentType,
  MenuCategory,
  MenuItem,
  OrderAcceptanceMode,
  OrderStatus,
  PaymentRecord,
  PlanId,
  PublicPlatformConfig,
  PublicUser,
  ReservationStatus,
  Restaurant,
  RestaurantNotification,
  RestaurantTable,
  TableReservation,
  TableStatus,
  TableType,
} from '../types';

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ غير متوقع في الخادم.');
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
  menuLimited?: boolean;
}> {
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}`);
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
  const qs = new URLSearchParams({
    orderNumber: orderNumber.trim(),
    phone: phone.trim(),
  }).toString();
  return apiRequest(`/api/public/menu/${encodeURIComponent(slug)}/orders-lookup?${qs}`);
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

export function authGoogle(credential: string): Promise<{ token: string; user: PublicUser }> {
  return apiRequest('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}

export function authFirebase(payload: {
  idToken: string;
  name?: string;
  restaurantName?: string;
  phone?: string;
}): Promise<{ token: string; user: PublicUser }> {
  return apiRequest('/api/auth/firebase', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMyWorkspace(
  token: string,
  restaurantId?: string
): Promise<{
  user: PublicUser;
  restaurants: Restaurant[];
  activeRestaurant: Restaurant | null;
  categories: MenuCategory[];
  items: MenuItem[];
  payments: PaymentRecord[];
  tables: RestaurantTable[];
  orders: CustomerOrder[];
  reservations: TableReservation[];
  notifications: RestaurantNotification[];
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
    tagline: string;
    phone: string;
    whatsappNumber: string;
    email: string;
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
    allowPickup: boolean;
    allowDineIn: boolean;
    orderAcceptanceMode: OrderAcceptanceMode;
    printerConfig: import('../types').PrinterConfig;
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

export function createCategory(
  token: string,
  payload: { restaurantId: string; name: string; nameEn?: string }
): Promise<{ category: MenuCategory }> {
  return apiRequest(
    '/api/categories',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
}

export function deleteCategory(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function createItem(
  token: string,
  payload: {
    restaurantId: string;
    categoryId: string;
    name: string;
    nameEn?: string;
    description: string;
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
  }
): Promise<{ item: MenuItem }> {
  return apiRequest(
    '/api/items',
    {
      method: 'POST',
      body: JSON.stringify(payload),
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
  }>
): Promise<{ item: MenuItem }> {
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
    status: TableStatus;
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

export function deleteTable(token: string, id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/api/tables/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export function updateOrderStatus(
  token: string,
  id: string,
  status: OrderStatus,
  extras?: { driverName?: string; driverPhone?: string; estimatedMinutes?: number }
): Promise<{ order: CustomerOrder }> {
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
  status: ReservationStatus
): Promise<{ reservation: TableReservation }> {
  return apiRequest(
    `/api/reservations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token
  );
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

export function createPayPalOrder(
  token: string,
  payload: {
    restaurantId: string;
    planId: PlanId;
    billingCycle: BillingCycle;
    returnUrl?: string;
    cancelUrl?: string;
  }
): Promise<{ orderId: string; approvalUrl: string | null; amount: number; mode: 'sandbox' | 'live' }> {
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
  payload: { orderId: string; restaurantId: string; planId: PlanId; billingCycle: BillingCycle }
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

export function activatePreviewPlan(
  token: string,
  payload: { restaurantId: string; planId: PlanId; billingCycle: BillingCycle }
): Promise<{ restaurant: Restaurant; payment: PaymentRecord }> {
  return apiRequest(
    '/api/subscriptions/activate-preview',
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
    instagramUrl?: string;
    paypalMode?: 'sandbox' | 'live';
  }
): Promise<{ updatedAt: string }> {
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

export async function searchAddressText(
  query: string,
  lang: 'ar' | 'en'
): Promise<{ lat: number; lng: number; address: string } | null> {
  const res = await fetch(
    `/api/public/maps/geocode-text?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`
  );
  const data = (await res.json().catch(() => ({}))) as {
    lat?: number;
    lng?: number;
    address?: string;
    quotaExceeded?: boolean;
    error?: { status?: string } | string;
  };
  if (
    res.status === 429 ||
    data.quotaExceeded ||
    (typeof data.error === 'object' && data.error?.status === 'RESOURCE_EXHAUSTED')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return null;
  }
  if (!res.ok || typeof data.lat !== 'number' || typeof data.lng !== 'number') {
    return null;
  }
  return {
    lat: data.lat,
    lng: data.lng,
    address: data.address || query,
  };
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
