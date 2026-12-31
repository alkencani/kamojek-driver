import crypto from 'crypto';
import {
  AdminSubRole,
  ChatMessageRecord,
  DriverApplicantWithDocs,
  DriverDocType,
  DriverDocumentRecord,
  DriverProfileRecord,
  DriverStatus,
  DriverVehicleType,
  DriverVerificationStatus,
  DriverWithUser,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentRecord,
  PRIMARY_SUPER_ADMIN_EMAIL,
  ProductRecord,
  ProductType,
  PromoRecord,
  TariffRecord,
  TariffServiceType,
  UserRecord,
  UserRole,
} from '../types.ts';
import {
  ClaimOrderResult,
  CreateOrderInput,
  CreateUserInput,
  DataRepository,
  OrderFilter,
} from './types.ts';

function nowIso(): string {
  return new Date().toISOString();
}

export class MemoryRepository implements DataRepository {
  private users = new Map<string, UserRecord>();
  private drivers = new Map<string, DriverProfileRecord>();
  private driverDocuments = new Map<string, DriverDocumentRecord>();
  private tariffs = new Map<string, TariffRecord>();
  private products = new Map<string, ProductRecord>();
  private promos = new Map<string, PromoRecord>();
  private orders = new Map<string, OrderRecord>();
  private history: OrderStatusHistoryRecord[] = [];
  private payments = new Map<string, PaymentRecord>();
  private chats: ChatMessageRecord[] = [];

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    const ts = nowIso();
    const baseTariffs: Array<[string, string, TariffServiceType, number, number, number, number]> = [
      ['default', 'Default Indonesia', 'motor', 5000, 2400, 8000, 0],
      ['default', 'Default Indonesia', 'mobil', 10000, 4500, 15000, 0],
      ['default', 'Default Indonesia', 'kurir', 7000, 2500, 9000, 0],
      ['default', 'Default Indonesia', 'food', 5000, 2200, 7000, 2000],
      ['jakarta', 'Jakarta', 'motor', 6000, 2800, 10000, 0],
      ['jakarta', 'Jakarta', 'mobil', 12000, 5000, 18000, 0],
      ['jakarta', 'Jakarta', 'kurir', 8000, 2900, 12000, 0],
      ['jakarta', 'Jakarta', 'food', 6000, 2500, 8000, 2000],
    ];
    for (const [regionCode, regionName, serviceType, baseFare, perKmRate, minFare, serviceFee] of baseTariffs) {
      const key = `${regionCode}:${serviceType}`;
      this.tariffs.set(key, {
        id: crypto.randomUUID(),
        region_code: regionCode,
        region_name: regionName,
        service_type: serviceType,
        base_fare: baseFare,
        per_km_rate: perKmRate,
        min_fare: minFare,
        service_fee: serviceFee,
        is_active: true,
        created_at: ts,
        updated_at: ts,
      });
    }

    const sampleProduct: ProductRecord = {
      id: crypto.randomUUID(),
      slug: 'wpap-potret-merah',
      product_type: 'desain',
      category: 'WPAP',
      title: 'WPAP Potret Kontras Merah (Contoh)',
      description: 'Desain contoh bergaya hitam-putih-merah KamOj.',
      price: 85000,
      price_max: null,
      file_format: 'PNG, PDF, AI',
      page_count: null,
      estimated_days: null,
      is_sample: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    };
    this.products.set(sampleProduct.id, sampleProduct);

    const promo: PromoRecord = {
      id: crypto.randomUUID(),
      code: 'KAMOJBARU',
      title: 'Diskon Pengguna Baru 20%',
      discount_percent: 20,
      max_discount: 10000,
      min_order_amount: 10000,
      service_scope: 'semua',
      valid_until: '2099-12-31',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    };
    this.promos.set(promo.id, promo);
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    // Nothing to close
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const target = email.toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === target) return { ...u };
    }
    return null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async createUser(
    input: CreateUserInput
  ): Promise<{ user: UserRecord; driverProfile?: DriverProfileRecord }> {
    const existing = await this.findUserByEmail(input.email);
    if (existing) {
      throw Object.assign(new Error('Email sudah terdaftar.'), { code: '23505' });
    }
    if (input.driverProfile) {
      const plateUpper = input.driverProfile.plateNumber.toUpperCase();
      for (const d of this.drivers.values()) {
        if (d.plate_number.toUpperCase() === plateUpper) {
          throw Object.assign(new Error('Nomor plat sudah terdaftar.'), { code: '23505' });
        }
      }
    }

    const ts = nowIso();
    const normalizedEmail = input.email.toLowerCase();
    const resolvedAdminRole: AdminSubRole =
      normalizedEmail === PRIMARY_SUPER_ADMIN_EMAIL
        ? 'Super Admin'
        : input.adminRole || 'Admin Operasional';
    const user: UserRecord = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      phone: input.phone || null,
      full_name: input.fullName,
      password_hash: input.passwordHash,
      role: input.role,
      admin_role: resolvedAdminRole,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    };
    this.users.set(user.id, user);

    let driverProfile: DriverProfileRecord | undefined;
    if (input.role === 'driver' && input.driverProfile) {
      const verificationStatus: DriverVerificationStatus =
        input.driverProfile.verificationStatus || 'pending';
      driverProfile = {
        user_id: user.id,
        vehicle_type: input.driverProfile.vehicleType,
        vehicle_model: input.driverProfile.vehicleModel,
        plate_number: input.driverProfile.plateNumber.toUpperCase(),
        city: input.driverProfile.city || 'Jakarta',
        status: 'offline',
        rating: 5.0,
        rating_override: null,
        total_trips: 0,
        last_lat: null,
        last_lng: null,
        location_updated_at: null,
        verified_by_admin: verificationStatus === 'approved',
        verification_status: verificationStatus,
        rejection_reason: null,
        verified_at: null,
        verified_by: null,
        created_at: ts,
        updated_at: ts,
      };
      this.drivers.set(user.id, driverProfile);

      if (input.driverDocuments && input.driverDocuments.length > 0) {
        for (const doc of input.driverDocuments) {
          const rec: DriverDocumentRecord = {
            id: crypto.randomUUID(),
            user_id: user.id,
            doc_type: doc.docType,
            mime_type: doc.mimeType,
            file_name: doc.fileName,
            size_bytes: doc.imageData.length,
            image_data: doc.imageData,
            created_at: ts,
          };
          this.driverDocuments.set(`${user.id}:${doc.docType}`, rec);
        }
      }
    }

    return {
      user: { ...user },
      driverProfile: driverProfile ? { ...driverProfile } : undefined,
    };
  }

  async listAdmins(): Promise<UserRecord[]> {
    return Array.from(this.users.values())
      .filter((u) => u.role === 'admin')
      .sort((a, b) => {
        const aPrim = a.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL ? 0 : 1;
        const bPrim = b.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL ? 0 : 1;
        if (aPrim !== bPrim) return aPrim - bPrim;
        return a.created_at.localeCompare(b.created_at);
      })
      .map((u) => ({ ...u }));
  }

  async updateAdminMember(
    id: string,
    patch: { adminRole?: AdminSubRole; isActive?: boolean }
  ): Promise<UserRecord | null> {
    const u = this.users.get(id);
    if (!u || u.role !== 'admin') return null;
    if (patch.adminRole !== undefined) u.admin_role = patch.adminRole;
    if (patch.isActive !== undefined) u.is_active = patch.isActive;
    u.updated_at = nowIso();
    return { ...u };
  }

  async syncAdminCredential(
    id: string,
    patch: {
      role?: UserRole;
      adminRole?: AdminSubRole;
      isActive?: boolean;
      passwordHash?: string;
      fullName?: string;
    }
  ): Promise<UserRecord | null> {
    const u = this.users.get(id);
    if (!u) return null;
    if (patch.role !== undefined) u.role = patch.role;
    if (patch.adminRole !== undefined) u.admin_role = patch.adminRole;
    if (patch.isActive !== undefined) u.is_active = patch.isActive;
    if (patch.passwordHash !== undefined) u.password_hash = patch.passwordHash;
    if (patch.fullName !== undefined) u.full_name = patch.fullName;
    u.updated_at = nowIso();
    return { ...u };
  }

  async deleteAdminMember(id: string): Promise<boolean> {
    const u = this.users.get(id);
    if (!u || u.role !== 'admin') return false;
    if (u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) return false;
    return this.users.delete(id);
  }

  async getDriverProfile(userId: string): Promise<DriverProfileRecord | null> {
    const d = this.drivers.get(userId);
    return d ? { ...d } : null;
  }

  async updateDriverStatus(
    userId: string,
    patch: { status: DriverStatus; lat?: number; lng?: number; city?: string }
  ): Promise<DriverProfileRecord | null> {
    const d = this.drivers.get(userId);
    if (!d) return null;
    const ts = nowIso();
    d.status = patch.status;
    if (patch.lat !== undefined && patch.lng !== undefined) {
      d.last_lat = patch.lat;
      d.last_lng = patch.lng;
      d.location_updated_at = ts;
    }
    if (patch.city) d.city = patch.city;
    d.updated_at = ts;
    return { ...d };
  }

  async listDrivers(filter?: {
    city?: string;
    status?: DriverStatus;
    verificationStatus?: DriverVerificationStatus;
  }): Promise<DriverWithUser[]> {
    const out: DriverWithUser[] = [];
    for (const d of this.drivers.values()) {
      if (filter?.verificationStatus && d.verification_status !== filter.verificationStatus) {
        continue;
      }
      if (filter?.status && d.status !== filter.status) continue;
      if (filter?.city && d.city.toLowerCase() !== filter.city.toLowerCase()) continue;
      const u = this.users.get(d.user_id);
      if (!u) continue;
      out.push({
        ...d,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        is_active: u.is_active,
      });
    }
    return out;
  }

  async listDriverApplicants(
    status: 'pending' | 'rejected' | 'all' = 'all'
  ): Promise<DriverApplicantWithDocs[]> {
    const out: DriverApplicantWithDocs[] = [];
    for (const d of this.drivers.values()) {
      if (status === 'pending' && d.verification_status !== 'pending') continue;
      if (status === 'rejected' && d.verification_status !== 'rejected') continue;
      if (
        status === 'all' &&
        d.verification_status !== 'pending' &&
        d.verification_status !== 'rejected'
      ) {
        continue;
      }
      const u = this.users.get(d.user_id);
      if (!u) continue;
      const documents: DriverDocType[] = [];
      for (const docType of ['ktp', 'sim', 'stnk', 'skck', 'profil'] as DriverDocType[]) {
        if (this.driverDocuments.has(`${d.user_id}:${docType}`)) {
          documents.push(docType);
        }
      }
      out.push({
        ...d,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        is_active: u.is_active,
        documents,
      });
    }
    return out.sort((a, b) => {
      if (a.verification_status !== b.verification_status) {
        return a.verification_status === 'pending' ? -1 : 1;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }

  async getDriverDocument(
    userId: string,
    docType: DriverDocType
  ): Promise<DriverDocumentRecord | null> {
    const doc = this.driverDocuments.get(`${userId}:${docType}`);
    return doc ? { ...doc } : null;
  }

  async verifyDriver(
    userId: string,
    decision: 'approved' | 'rejected',
    adminUserId: string,
    reason?: string
  ): Promise<DriverWithUser | null> {
    const d = this.drivers.get(userId);
    const u = this.users.get(userId);
    if (!d || !u) return null;
    const ts = nowIso();
    d.verification_status = decision;
    d.verified_by_admin = decision === 'approved';
    d.rejection_reason = decision === 'rejected' ? reason?.trim() || null : null;
    d.verified_at = ts;
    d.verified_by = adminUserId;
    d.updated_at = ts;
    return {
      ...d,
      full_name: u.full_name,
      email: u.email,
      phone: u.phone,
      is_active: u.is_active,
    };
  }

  async deleteDriver(userId: string): Promise<boolean> {
    const u = this.users.get(userId);
    if (!u || u.role !== 'driver') return false;
    this.users.delete(userId);
    this.drivers.delete(userId);
    for (const docType of ['ktp', 'sim', 'stnk', 'skck', 'profil'] as DriverDocType[]) {
      this.driverDocuments.delete(`${userId}:${docType}`);
    }
    return true;
  }

  async adminUpdateDriver(
    userId: string,
    patch: {
      status?: DriverStatus;
      verifiedByAdmin?: boolean;
      city?: string;
      vehicleModel?: string;
      ratingOverride?: number | null;
    }
  ): Promise<DriverProfileRecord | null> {
    const d = this.drivers.get(userId);
    if (!d) return null;
    if (patch.status !== undefined) d.status = patch.status;
    if (patch.verifiedByAdmin !== undefined) d.verified_by_admin = patch.verifiedByAdmin;
    if (patch.city !== undefined) d.city = patch.city;
    if (patch.vehicleModel !== undefined) d.vehicle_model = patch.vehicleModel;
    if (patch.ratingOverride !== undefined) d.rating_override = patch.ratingOverride;
    d.updated_at = nowIso();
    return { ...d };
  }

  async listTariffs(regionCode?: string): Promise<TariffRecord[]> {
    const out: TariffRecord[] = [];
    for (const t of this.tariffs.values()) {
      if (!regionCode || t.region_code === regionCode.toLowerCase()) {
        out.push({ ...t });
      }
    }
    return out;
  }

  async getTariff(regionCode: string, serviceType: TariffServiceType): Promise<TariffRecord | null> {
    const direct = this.tariffs.get(`${regionCode.toLowerCase()}:${serviceType}`);
    if (direct && direct.is_active) return { ...direct };
    const fallback = this.tariffs.get(`default:${serviceType}`);
    return fallback && fallback.is_active ? { ...fallback } : null;
  }

  async upsertTariff(input: {
    regionCode: string;
    regionName: string;
    serviceType: TariffServiceType;
    baseFare: number;
    perKmRate: number;
    minFare: number;
    serviceFee: number;
    isActive: boolean;
  }): Promise<TariffRecord> {
    const key = `${input.regionCode.toLowerCase()}:${input.serviceType}`;
    const existing = this.tariffs.get(key);
    const ts = nowIso();
    const record: TariffRecord = {
      id: existing?.id || crypto.randomUUID(),
      region_code: input.regionCode.toLowerCase(),
      region_name: input.regionName,
      service_type: input.serviceType,
      base_fare: input.baseFare,
      per_km_rate: input.perKmRate,
      min_fare: input.minFare,
      service_fee: input.serviceFee,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts,
    };
    this.tariffs.set(key, record);
    return { ...record };
  }

  async listProducts(filter?: {
    productType?: ProductType;
    includeInactive?: boolean;
  }): Promise<ProductRecord[]> {
    return Array.from(this.products.values())
      .filter((p) => {
        if (!filter?.includeInactive && !p.is_active) return false;
        if (filter?.productType && p.product_type !== filter.productType) return false;
        return true;
      })
      .map((p) => ({ ...p }));
  }

  async getProductById(id: string): Promise<ProductRecord | null> {
    const p = this.products.get(id);
    return p ? { ...p } : null;
  }

  async upsertProduct(input: {
    id?: string;
    slug?: string;
    productType: ProductType;
    category: string;
    title: string;
    description: string;
    price: number;
    priceMax?: number | null;
    fileFormat?: string;
    pageCount?: number | null;
    estimatedDays?: string;
    isSample: boolean;
    isActive: boolean;
  }): Promise<ProductRecord> {
    const ts = nowIso();
    const id = input.id || crypto.randomUUID();
    const existing = this.products.get(id);
    const record: ProductRecord = {
      id,
      slug: input.slug || existing?.slug || null,
      product_type: input.productType,
      category: input.category,
      title: input.title,
      description: input.description,
      price: input.price,
      price_max: input.priceMax ?? null,
      file_format: input.fileFormat || null,
      page_count: input.pageCount ?? null,
      estimated_days: input.estimatedDays || null,
      is_sample: input.isSample,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts,
    };
    this.products.set(id, record);
    return { ...record };
  }

  async deleteProduct(id: string): Promise<boolean> {
    return this.products.delete(id);
  }

  async listPromos(filter?: { includeInactive?: boolean }): Promise<PromoRecord[]> {
    const today = new Date().toISOString().slice(0, 10);
    return Array.from(this.promos.values())
      .filter((p) => {
        if (!filter?.includeInactive) {
          return p.is_active && p.valid_until >= today;
        }
        return true;
      })
      .map((p) => ({ ...p }));
  }

  async findActivePromoByCode(code: string): Promise<PromoRecord | null> {
    const target = code.trim().toUpperCase();
    const today = new Date().toISOString().slice(0, 10);
    for (const p of this.promos.values()) {
      if (p.code.toUpperCase() === target && p.is_active && p.valid_until >= today) {
        return { ...p };
      }
    }
    return null;
  }

  async upsertPromo(input: {
    id?: string;
    code: string;
    title: string;
    discountPercent: number;
    maxDiscount?: number | null;
    minOrderAmount: number;
    serviceScope: 'semua' | OrderRecord['service_type'];
    validUntil: string;
    isActive: boolean;
  }): Promise<PromoRecord> {
    const ts = nowIso();
    const id = input.id || crypto.randomUUID();
    const existing = this.promos.get(id);
    const record: PromoRecord = {
      id,
      code: input.code.toUpperCase(),
      title: input.title,
      discount_percent: input.discountPercent,
      max_discount: input.maxDiscount ?? null,
      min_order_amount: input.minOrderAmount,
      service_scope: input.serviceScope,
      valid_until: input.validUntil,
      is_active: input.isActive,
      created_at: existing?.created_at || ts,
      updated_at: ts,
    };
    this.promos.set(id, record);
    return { ...record };
  }

  async deletePromo(id: string): Promise<boolean> {
    return this.promos.delete(id);
  }

  async createOrder(
    input: CreateOrderInput
  ): Promise<{ order: OrderRecord; payment: PaymentRecord }> {
    const ts = nowIso();
    const order: OrderRecord = {
      id: crypto.randomUUID(),
      order_code: input.orderCode,
      service_type: input.serviceType,
      customer_id: input.customerId,
      driver_id: null,
      product_id: input.productId ?? null,
      region_code: input.regionCode,
      pickup_name: input.pickupName ?? null,
      pickup_address: input.pickupAddress ?? null,
      pickup_lat: input.pickupLat ?? null,
      pickup_lng: input.pickupLng ?? null,
      destination_name: input.destinationName ?? null,
      destination_address: input.destinationAddress ?? null,
      destination_lat: input.destinationLat ?? null,
      destination_lng: input.destinationLng ?? null,
      distance_km: input.distanceKm,
      subtotal_amount: input.subtotalAmount,
      service_fee: input.serviceFee,
      discount_amount: input.discountAmount,
      total_amount: input.totalAmount,
      promo_code: input.promoCode ?? null,
      payment_method: input.paymentMethod,
      status: 'baru',
      notes: input.notes ?? null,
      metadata: input.metadata || {},
      accepted_at: null,
      completed_at: null,
      cancelled_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.orders.set(order.id, order);

    this.history.push({
      id: crypto.randomUUID(),
      order_id: order.id,
      from_status: null,
      to_status: 'baru',
      changed_by: input.customerId,
      changed_by_role: 'customer',
      note: 'Pesanan dibuat.',
      created_at: ts,
    });

    const payment: PaymentRecord = {
      id: crypto.randomUUID(),
      order_id: order.id,
      method: input.paymentMethod,
      amount: input.totalAmount,
      status: 'menunggu',
      provider: null,
      provider_reference: null,
      paid_at: null,
      created_at: ts,
      updated_at: ts,
    };
    this.payments.set(order.id, payment);

    return { order: { ...order }, payment: { ...payment } };
  }

  async getOrderById(id: string): Promise<OrderRecord | null> {
    const o = this.orders.get(id);
    return o ? { ...o } : null;
  }

  async listOrdersForCustomer(customerId: string): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .filter((o) => o.customer_id === customerId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({ ...o }));
  }

  async listOrdersForDriver(driverId: string): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .filter((o) => o.driver_id === driverId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({ ...o }));
  }

  async listAvailableOrdersForDriver(vehicleType: DriverVehicleType): Promise<OrderRecord[]> {
    const allowedServices =
      vehicleType === 'mobil' ? ['mobil'] : ['motor', 'kurir', 'food'];
    return Array.from(this.orders.values())
      .filter(
        (o) =>
          o.status === 'baru' &&
          o.driver_id === null &&
          allowedServices.includes(o.service_type)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({ ...o }));
  }

  async listAllOrders(filter?: OrderFilter): Promise<OrderRecord[]> {
    return Array.from(this.orders.values())
      .filter((o) => {
        if (filter?.serviceType && o.service_type !== filter.serviceType) return false;
        if (filter?.status && o.status !== filter.status) return false;
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, filter?.limit || 100)
      .map((o) => ({ ...o }));
  }

  // Single-threaded atomic claim mirroring PostgreSQL UPDATE ... WHERE status='baru' AND driver_id IS NULL
  async claimOrderAtomic(orderId: string, driverId: string): Promise<ClaimOrderResult> {
    const driver = this.drivers.get(driverId);
    if (!driver || driver.status !== 'online') {
      return { ok: false, reason: 'driver_unavailable' };
    }
    const order = this.orders.get(orderId);
    if (!order) return { ok: false, reason: 'not_found' };
    if (order.driver_id !== null) return { ok: false, reason: 'already_claimed' };
    if (order.status !== 'baru') return { ok: false, reason: 'wrong_status' };

    const compatible =
      driver.vehicle_type === 'mobil'
        ? order.service_type === 'mobil'
        : order.service_type === 'motor' ||
          order.service_type === 'kurir' ||
          order.service_type === 'food';
    if (!compatible) return { ok: false, reason: 'wrong_vehicle' };

    const ts = nowIso();
    order.driver_id = driverId;
    order.status = 'diterima';
    order.accepted_at = ts;
    order.updated_at = ts;
    driver.status = 'sibuk';
    driver.updated_at = ts;

    this.history.push({
      id: crypto.randomUUID(),
      order_id: order.id,
      from_status: 'baru',
      to_status: 'diterima',
      changed_by: driverId,
      changed_by_role: 'driver',
      note: 'Order diterima oleh driver.',
      created_at: ts,
    });

    return { ok: true, order: { ...order } };
  }

  async updateOrderStatus(
    orderId: string,
    toStatus: OrderStatus,
    changedBy: string,
    changedByRole: UserRecord['role'] | 'system',
    note?: string
  ): Promise<OrderRecord | null> {
    const order = this.orders.get(orderId);
    if (!order) return null;
    const fromStatus = order.status;
    const ts = nowIso();
    order.status = toStatus;
    order.updated_at = ts;
    if (toStatus === 'selesai') {
      order.completed_at = ts;
      const payment = this.payments.get(orderId);
      if (payment && payment.method === 'tunai') {
        payment.status = 'dibayar';
        payment.paid_at = ts;
        payment.updated_at = ts;
      }
      if (order.driver_id) {
        const d = this.drivers.get(order.driver_id);
        if (d) {
          d.status = 'online';
          d.total_trips += 1;
          d.updated_at = ts;
        }
      }
    }
    if (toStatus === 'dibatalkan') {
      order.cancelled_at = ts;
      if (order.driver_id) {
        const d = this.drivers.get(order.driver_id);
        if (d && d.status === 'sibuk') {
          d.status = 'online';
          d.updated_at = ts;
        }
      }
    }

    this.history.push({
      id: crypto.randomUUID(),
      order_id: orderId,
      from_status: fromStatus,
      to_status: toStatus,
      changed_by: changedBy,
      changed_by_role: changedByRole,
      note: note || null,
      created_at: ts,
    });

    return { ...order };
  }

  async listOrderHistory(orderId: string): Promise<OrderStatusHistoryRecord[]> {
    return this.history
      .filter((h) => h.order_id === orderId)
      .map((h) => ({ ...h }));
  }

  async getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const p = this.payments.get(orderId);
    return p ? { ...p } : null;
  }

  async listChatMessages(orderId: string): Promise<ChatMessageRecord[]> {
    return this.chats
      .filter((c) => c.order_id === orderId)
      .map((c) => ({ ...c }));
  }

  async addChatMessage(input: {
    orderId: string;
    senderId: string;
    senderRole: UserRecord['role'];
    body: string;
  }): Promise<ChatMessageRecord> {
    const msg: ChatMessageRecord = {
      id: crypto.randomUUID(),
      order_id: input.orderId,
      sender_id: input.senderId,
      sender_role: input.senderRole,
      body: input.body,
      created_at: nowIso(),
    };
    this.chats.push(msg);
    return { ...msg };
  }
}
