/**
 * Optional KamOjek Backend API Client.
 * Active ONLY when VITE_API_URL is configured.
 * If empty or the backend is offline, the app seamlessly stays in local simulation mode.
 *
 * Security note: JWT bearer tokens are kept strictly in JavaScript memory (never localStorage).
 */

export type ApiUserRole = 'customer' | 'driver' | 'admin';
export type ApiAdminSubRole =
  | 'Super Admin'
  | 'Admin Operasional'
  | 'Admin Keuangan'
  | 'Admin Support';

export type ApiDriverDocType = 'ktp' | 'sim' | 'stnk' | 'skck' | 'profil';
export type ApiDriverVehicleType = 'motor' | 'mobil' | 'kurir';
export type ApiDriverVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface ApiDriverProfile {
  user_id: string;
  vehicle_type: ApiDriverVehicleType;
  vehicle_model: string;
  plate_number: string;
  city: string;
  status: 'online' | 'offline' | 'sibuk';
  rating: number;
  rating_override: number | null;
  total_trips: number;
  verified_by_admin: boolean;
  verification_status: ApiDriverVerificationStatus;
  rejection_reason: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiRealDriver extends ApiDriverProfile {
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
}

export interface ApiDriverApplicant extends ApiRealDriver {
  documents: ApiDriverDocType[];
}

export interface ApiUser {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: ApiUserRole;
  admin_role?: ApiAdminSubRole | null;
  is_active: boolean;
  created_at: string;
}

export interface ApiAdminMember {
  id: string;
  email: string;
  full_name: string;
  role: 'admin';
  admin_role: ApiAdminSubRole;
  is_active: boolean;
  is_primary_super_admin: boolean;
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
  timeoutMs = 6000,
  allowSameOrigin = false
): Promise<T> {
  if (!RAW_BASE_URL && !allowSameOrigin) {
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
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new Error('Server API backend tidak aktif atau tidak merespons JSON.');
    }
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (payload as { error?: string })?.error || `Permintaan API gagal (${res.status}).`
      );
    }
    return payload as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Koneksi ke server backend timeout. Coba lagi.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export const kamojekApi = {
  checkHealth(): Promise<ApiHealthResponse> {
    return apiRequest<ApiHealthResponse>('/api/health', { method: 'GET' }, 4000, true);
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

  adminLogin(email: string, password: string) {
    return apiRequest<{ token: string; user: ApiAdminMember }>(
      '/api/admin/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      6000,
      true
    );
  },

  listAdminTeam() {
    return apiRequest<{ admins: ApiAdminMember[] }>(
      '/api/admin/team',
      { method: 'GET' },
      6000,
      true
    );
  },

  createAdminMember(body: {
    fullName: string;
    email: string;
    password: string;
    adminRole: ApiAdminSubRole;
  }) {
    return apiRequest<{ admin: ApiAdminMember }>(
      '/api/admin/team',
      { method: 'POST', body: JSON.stringify(body) },
      6000,
      true
    );
  },

  updateAdminMember(
    id: string,
    body: { adminRole?: ApiAdminSubRole; isActive?: boolean }
  ) {
    return apiRequest<{ admin: ApiAdminMember }>(
      `/api/admin/team/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      6000,
      true
    );
  },

  deleteAdminMember(id: string) {
    return apiRequest<{ ok: boolean }>(
      `/api/admin/team/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      6000,
      true
    );
  },

  driverRegister(body: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    vehicleType: ApiDriverVehicleType;
    vehicleModel: string;
    plateNumber: string;
    city: string;
    documents: Record<ApiDriverDocType, { dataUrl: string; fileName?: string }>;
  }) {
    return apiRequest<{
      pendingVerification: boolean;
      message: string;
      applicant: ApiDriverApplicant;
    }>(
      '/api/driver/register',
      { method: 'POST', body: JSON.stringify(body) },
      25000,
      true
    );
  },

  driverLogin(email: string, password: string) {
    return apiRequest<{ token: string; user: ApiUser; driverProfile: ApiDriverProfile }>(
      '/api/driver/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      8000,
      true
    );
  },

  updateDriverStatus(status: 'online' | 'offline' | 'sibuk', city?: string) {
    return apiRequest<{ driverProfile: ApiDriverProfile }>(
      '/api/driver/status',
      { method: 'PATCH', body: JSON.stringify({ status, city }) },
      6000,
      true
    );
  },

  listAdminDriversReal(filter?: { city?: string; status?: 'online' | 'offline' | 'sibuk' }) {
    const params = new URLSearchParams();
    if (filter?.city) params.set('city', filter.city);
    if (filter?.status) params.set('status', filter.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiRequest<{ drivers: ApiRealDriver[] }>(
      `/api/admin/drivers${qs}`,
      { method: 'GET' },
      8000,
      true
    );
  },

  listAdminDriverApplicants(status: 'pending' | 'rejected' | 'all' = 'all') {
    return apiRequest<{ applicants: ApiDriverApplicant[] }>(
      `/api/admin/driver-applicants?status=${encodeURIComponent(status)}`,
      { method: 'GET' },
      8000,
      true
    );
  },

  verifyAdminDriver(userId: string, decision: 'approved' | 'rejected', reason?: string) {
    return apiRequest<{ driver: ApiRealDriver }>(
      `/api/admin/drivers/${encodeURIComponent(userId)}/verify`,
      { method: 'PATCH', body: JSON.stringify({ decision, reason }) },
      8000,
      true
    );
  },

  updateAdminDriverReal(
    userId: string,
    patch: {
      status?: 'online' | 'offline' | 'sibuk';
      city?: string;
      vehicleModel?: string;
      ratingOverride?: number | null;
    }
  ) {
    return apiRequest<{ driverProfile: ApiDriverProfile }>(
      `/api/admin/drivers/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      6000,
      true
    );
  },

  deleteAdminDriverReal(userId: string) {
    return apiRequest<{ ok: boolean }>(
      `/api/admin/drivers/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
      6000,
      true
    );
  },

  async fetchAdminDriverDocumentBlobUrl(
    userId: string,
    docType: ApiDriverDocType
  ): Promise<string> {
    const headers = new Headers();
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(
      `${RAW_BASE_URL}/api/admin/drivers/${encodeURIComponent(userId)}/documents/${encodeURIComponent(docType)}`,
      { method: 'GET', headers }
    );
    if (!res.ok) {
      throw new Error(`Gagal memuat foto ${docType.toUpperCase()} (${res.status}).`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  me() {
    return apiRequest<{ user: ApiUser | ApiAdminMember; driverProfile: ApiDriverProfile | null }>(
      '/api/auth/me',
      { method: 'GET' },
      6000,
      true
    );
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
