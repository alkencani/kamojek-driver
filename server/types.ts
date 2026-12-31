export type UserRole = 'customer' | 'driver' | 'admin';
export type AdminSubRole =
  | 'Super Admin'
  | 'Admin Operasional'
  | 'Admin Keuangan'
  | 'Admin Support';
export const PRIMARY_SUPER_ADMIN_EMAIL = 'alkencanistore@gmail.com';
export type DriverVehicleType = 'motor' | 'mobil' | 'kurir';
export type DriverStatus = 'online' | 'offline' | 'sibuk';
export type DriverVerificationStatus = 'pending' | 'approved' | 'rejected';
export type DriverDocType = 'ktp' | 'sim' | 'stnk' | 'skck' | 'profil';
export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type ServiceType =
  | 'motor'
  | 'mobil'
  | 'kurir'
  | 'food'
  | 'desain'
  | 'jasa'
  | 'ebook';
export type TariffServiceType = 'motor' | 'mobil' | 'kurir' | 'food';
export type ProductType = 'desain' | 'jasa' | 'ebook';
export type PaymentMethod = 'tunai' | 'qris' | 'saldo' | 'transfer';
export type PaymentStatus = 'menunggu' | 'dibayar' | 'gagal' | 'refund';
export type OrderStatus =
  | 'baru'
  | 'diterima'
  | 'menuju_jemput'
  | 'berjalan'
  | 'selesai'
  | 'dibatalkan';

export interface UserRecord {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  password_hash: string;
  role: UserRole;
  admin_role?: AdminSubRole | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
  admin_role?: AdminSubRole | null;
  is_active: boolean;
  created_at: string;
}

export interface PublicAdminUser {
  id: string;
  email: string;
  full_name: string;
  role: 'admin';
  admin_role: AdminSubRole;
  is_active: boolean;
  is_primary_super_admin: boolean;
  created_at: string;
}

export interface DriverProfileRecord {
  user_id: string;
  vehicle_type: DriverVehicleType;
  vehicle_model: string;
  plate_number: string;
  city: string;
  status: DriverStatus;
  rating: number;
  rating_override: number | null;
  total_trips: number;
  last_lat: number | null;
  last_lng: number | null;
  location_updated_at: string | null;
  verified_by_admin: boolean;
  verification_status: DriverVerificationStatus;
  rejection_reason: string | null;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DriverWithUser extends DriverProfileRecord {
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
}

export interface DriverApplicantWithDocs extends DriverWithUser {
  documents: DriverDocType[];
}

export interface DriverDocumentRecord {
  id: string;
  user_id: string;
  doc_type: DriverDocType;
  mime_type: AllowedImageMime;
  file_name: string;
  size_bytes: number;
  image_data: Buffer;
  created_at: string;
}

export interface TariffRecord {
  id: string;
  region_code: string;
  region_name: string;
  service_type: TariffServiceType;
  base_fare: number;
  per_km_rate: number;
  min_fare: number;
  service_fee: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  slug: string | null;
  product_type: ProductType;
  category: string;
  title: string;
  description: string;
  price: number;
  price_max: number | null;
  file_format: string | null;
  page_count: number | null;
  estimated_days: string | null;
  is_sample: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PromoRecord {
  id: string;
  code: string;
  title: string;
  discount_percent: number;
  max_discount: number | null;
  min_order_amount: number;
  service_scope: 'semua' | ServiceType;
  valid_until: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrderRecord {
  id: string;
  order_code: string;
  service_type: ServiceType;
  customer_id: string;
  driver_id: string | null;
  product_id: string | null;
  region_code: string;
  pickup_name: string | null;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  destination_name: string | null;
  destination_address: string | null;
  destination_lat: number | null;
  destination_lng: number | null;
  distance_km: number;
  subtotal_amount: number;
  service_fee: number;
  discount_amount: number;
  total_amount: number;
  promo_code: string | null;
  payment_method: PaymentMethod;
  status: OrderStatus;
  notes: string | null;
  metadata: Record<string, unknown>;
  accepted_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderStatusHistoryRecord {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by: string | null;
  changed_by_role: UserRole | 'system';
  note: string | null;
  created_at: string;
}

export interface ChatMessageRecord {
  id: string;
  order_id: string;
  sender_id: string;
  sender_role: UserRole;
  body: string;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  order_id: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  provider: string | null;
  provider_reference: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export function toPublicUser(u: UserRecord): PublicUser {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    full_name: u.full_name,
    role: u.role,
    admin_role: u.role === 'admin' ? u.admin_role || 'Super Admin' : u.admin_role ?? null,
    is_active: u.is_active,
    created_at: u.created_at,
  };
}

export function toPublicAdminUser(u: UserRecord): PublicAdminUser {
  const isPrimary = u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: 'admin',
    admin_role: isPrimary ? 'Super Admin' : u.admin_role || 'Admin Operasional',
    is_active: u.is_active,
    is_primary_super_admin: isPrimary,
    created_at: u.created_at,
  };
}
