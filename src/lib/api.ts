/**
 * Optional KamOjek Backend API Client.
 * Active ONLY when VITE_API_URL is configured.
 * If empty or the backend is offline, the app seamlessly stays in local simulation mode.
 *
 * Security note: JWT bearer tokens are kept strictly in JavaScript memory (never localStorage).
 */

export type ApiUserRole = 'customer' | 'driver' | 'admin';

export interface ApiUser {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: ApiUserRole;
  is_active: boolean;
  created_at: string;
}

export interface ApiOrder {
  id: string;
  order_code: string;
  service_type: 'motor' | 'mobil' | 'kurir' | 'food' | 'desain' | 'jasa' | 'ebook';
  customer_id: string;
  driver_id: string | null;
  status: 'baru' | 'diterima' | 'menuju_jemput' | 'berjalan' | 'selesai' | 'dibatalkan';
  distance_km: number;
  subtotal_amount: number;
  service_fee: number;
  discount_amount: number;
  total_amount: number;
  payment_method: 'tunai' | 'qris' | 'saldo' | 'transfer';
  created_at: string;
  updated_at: string;
}

export interface ApiOrderStatusResponse {
  id: string;
  order_code: string;
  status: ApiOrder['status'];
  driver_id: string | null;
  updated_at: string;
  history: Array<{
    id: string;
    from_status: string | null;
    to_status: string;
    changed_by_role: string;
    note: string | null;
    created_at: string;
  }>;
}

export interface ApiHealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  storageMode: 'postgres' | 'memory';
  databaseConnected: boolean;
  timestamp: string;
}

const RAW_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export function isBackendConfigured(): boolean {
  return RAW_BASE_URL.length > 0;
}

export function getApiBaseUrl(): string {
  return RAW_BASE_URL;
}

// Keep session token strictly in memory (never written to localStorage / sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<T> {
  if (!RAW_BASE_URL) {
    throw new Error('VITE_API_URL belum dikonfigurasi.');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  try {
    const res = await fetch(`${RAW_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (payload as { error?: string })?.error || `Permintaan API gagal (${res.status}).`
      );
    }
    return payload as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const kamojekApi = {
  checkHealth(): Promise<ApiHealthResponse> {
    return apiRequest<ApiHealthResponse>('/api/health', { method: 'GET' }, 4000);
  },

  register(body: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: 'customer' | 'driver';
    vehicleType?: 'motor' | 'mobil';
    vehicleModel?: string;
    plateNumber?: string;
    city?: string;
  }) {
    return apiRequest<{ token: string; user: ApiUser; driverProfile: unknown }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  login(email: string, password: string) {
    return apiRequest<{ token: string; user: ApiUser; driverProfile: unknown }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    );
  },

  me() {
    return apiRequest<{ user: ApiUser; driverProfile: unknown }>('/api/auth/me', {
      method: 'GET',
    });
  },

  getTariffs(region?: string) {
    const q = region ? `?region=${encodeURIComponent(region)}` : '';
    return apiRequest<{ tariffs: unknown[] }>(`/api/tariffs${q}`, { method: 'GET' });
  },

  getProducts(type?: 'desain' | 'jasa' | 'ebook') {
    const q = type ? `?type=${encodeURIComponent(type)}` : '';
    return apiRequest<{ products: unknown[] }>(`/api/products${q}`, { method: 'GET' });
  },

  getPromos() {
    return apiRequest<{ promos: unknown[] }>('/api/promos', { method: 'GET' });
  },

  createOrder(body: {
    serviceType: 'motor' | 'mobil' | 'kurir' | 'food' | 'desain' | 'jasa' | 'ebook';
    regionCode: string;
    paymentMethod: 'tunai' | 'qris' | 'saldo' | 'transfer';
    pickup?: { name: string; address: string; lat: number; lng: number };
    destination?: { name: string; address: string; lat: number; lng: number };
    productId?: string;
    promoCode?: string;
    parcelSize?: 'S' | 'M' | 'L';
    foodItems?: Array<{ name: string; unitPrice: number; quantity: number }>;
    notes?: string;
  }) {
    return apiRequest<{ order: ApiOrder; payment: unknown }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  listOrders() {
    return apiRequest<{ orders: ApiOrder[] }>('/api/orders', { method: 'GET' });
  },

  getOrderStatus(orderId: string) {
    return apiRequest<ApiOrderStatusResponse>(
      `/api/orders/${encodeURIComponent(orderId)}/status`,
      { method: 'GET' }
    );
  },

  updateOrderStatus(orderId: string, status: ApiOrder['status'], note?: string) {
    return apiRequest<{ order: ApiOrder }>(
      `/api/orders/${encodeURIComponent(orderId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, note }) }
    );
  },

  getOrderMessages(orderId: string) {
    return apiRequest<{
      messages: Array<{
        id: string;
        order_id: string;
        sender_id: string;
        sender_role: ApiUserRole;
        body: string;
        created_at: string;
      }>;
    }>(`/api/orders/${encodeURIComponent(orderId)}/messages`, { method: 'GET' });
  },

  sendOrderMessage(orderId: string, body: string) {
    return apiRequest<{ message: unknown }>(
      `/api/orders/${encodeURIComponent(orderId)}/messages`,
      { method: 'POST', body: JSON.stringify({ body }) }
    );
  },
};
