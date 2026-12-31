import {
  AdminSubRole,
  AllowedImageMime,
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
  PaymentMethod,
  PaymentRecord,
  ProductRecord,
  ProductType,
  PromoRecord,
  ServiceType,
  TariffRecord,
  TariffServiceType,
  UserRecord,
  UserRole,
} from '../types.ts';

export interface DriverDocumentInput {
  docType: DriverDocType;
  mimeType: AllowedImageMime;
  fileName: string;
  imageData: Buffer;
}

export interface CreateUserInput {
  email: string;
  phone?: string;
  fullName: string;
  passwordHash: string;
  role: UserRole;
  adminRole?: AdminSubRole;
  driverProfile?: {
    vehicleType: DriverVehicleType;
    vehicleModel: string;
    plateNumber: string;
    city: string;
    verificationStatus?: DriverVerificationStatus;
  };
  driverDocuments?: DriverDocumentInput[];
}

export interface CreateOrderInput {
  orderCode: string;
  serviceType: ServiceType;
  customerId: string;
  productId?: string | null;
  regionCode: string;
  pickupName?: string | null;
  pickupAddress?: string | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  destinationName?: string | null;
  destinationAddress?: string | null;
  destinationLat?: number | null;
  destinationLng?: number | null;
  distanceKm: number;
  subtotalAmount: number;
  serviceFee: number;
  discountAmount: number;
  totalAmount: number;
  promoCode?: string | null;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  metadata?: Record<string, unknown>;
}

export interface OrderFilter {
  serviceType?: ServiceType;
  status?: OrderStatus;
  limit?: number;
}

export interface ClaimOrderResult {
  ok: boolean;
  reason?: 'not_found' | 'already_claimed' | 'wrong_status' | 'wrong_vehicle' | 'driver_unavailable';
  order?: OrderRecord;
}

export interface DataRepository {
  ping(): Promise<boolean>;
  close(): Promise<void>;

  // Users, admins & drivers
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<{ user: UserRecord; driverProfile?: DriverProfileRecord }>;
  listAdmins(): Promise<UserRecord[]>;
  updateAdminMember(
    id: string,
    patch: { adminRole?: AdminSubRole; isActive?: boolean }
  ): Promise<UserRecord | null>;
  syncAdminCredential(
    id: string,
    patch: {
      role?: UserRole;
      adminRole?: AdminSubRole;
      isActive?: boolean;
      passwordHash?: string;
      fullName?: string;
    }
  ): Promise<UserRecord | null>;
  deleteAdminMember(id: string): Promise<boolean>;
  getDriverProfile(userId: string): Promise<DriverProfileRecord | null>;
  updateDriverStatus(
    userId: string,
    patch: { status: DriverStatus; lat?: number; lng?: number; city?: string }
  ): Promise<DriverProfileRecord | null>;
  listDrivers(filter?: {
    city?: string;
    status?: DriverStatus;
    verificationStatus?: DriverVerificationStatus;
  }): Promise<DriverWithUser[]>;
  listDriverApplicants(status?: 'pending' | 'rejected' | 'all'): Promise<DriverApplicantWithDocs[]>;
  getDriverDocument(userId: string, docType: DriverDocType): Promise<DriverDocumentRecord | null>;
  verifyDriver(
    userId: string,
    decision: 'approved' | 'rejected',
    adminUserId: string,
    reason?: string
  ): Promise<DriverWithUser | null>;
  deleteDriver(userId: string): Promise<boolean>;
  adminUpdateDriver(
    userId: string,
    patch: {
      status?: DriverStatus;
      verifiedByAdmin?: boolean;
      city?: string;
      vehicleModel?: string;
      ratingOverride?: number | null;
    }
  ): Promise<DriverProfileRecord | null>;

  // Catalogs
  listTariffs(regionCode?: string): Promise<TariffRecord[]>;
  getTariff(regionCode: string, serviceType: TariffServiceType): Promise<TariffRecord | null>;
  upsertTariff(input: {
    regionCode: string;
    regionName: string;
    serviceType: TariffServiceType;
    baseFare: number;
    perKmRate: number;
    minFare: number;
    serviceFee: number;
    isActive: boolean;
  }): Promise<TariffRecord>;

  listProducts(filter?: { productType?: ProductType; includeInactive?: boolean }): Promise<ProductRecord[]>;
  getProductById(id: string): Promise<ProductRecord | null>;
  upsertProduct(input: {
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
  }): Promise<ProductRecord>;
  deleteProduct(id: string): Promise<boolean>;

  listPromos(filter?: { includeInactive?: boolean }): Promise<PromoRecord[]>;
  findActivePromoByCode(code: string): Promise<PromoRecord | null>;
  upsertPromo(input: {
    id?: string;
    code: string;
    title: string;
    discountPercent: number;
    maxDiscount?: number | null;
    minOrderAmount: number;
    serviceScope: 'semua' | ServiceType;
    validUntil: string;
    isActive: boolean;
  }): Promise<PromoRecord>;
  deletePromo(id: string): Promise<boolean>;

  // Orders & history
  createOrder(input: CreateOrderInput): Promise<{ order: OrderRecord; payment: PaymentRecord }>;
  getOrderById(id: string): Promise<OrderRecord | null>;
  listOrdersForCustomer(customerId: string): Promise<OrderRecord[]>;
  listOrdersForDriver(driverId: string): Promise<OrderRecord[]>;
  listAvailableOrdersForDriver(vehicleType: DriverVehicleType): Promise<OrderRecord[]>;
  listAllOrders(filter?: OrderFilter): Promise<OrderRecord[]>;
  claimOrderAtomic(orderId: string, driverId: string): Promise<ClaimOrderResult>;
  updateOrderStatus(
    orderId: string,
    toStatus: OrderStatus,
    changedBy: string,
    changedByRole: UserRole | 'system',
    note?: string
  ): Promise<OrderRecord | null>;
  listOrderHistory(orderId: string): Promise<OrderStatusHistoryRecord[]>;
  getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null>;

  // Chat
  listChatMessages(orderId: string): Promise<ChatMessageRecord[]>;
  addChatMessage(input: {
    orderId: string;
    senderId: string;
    senderRole: UserRole;
    body: string;
  }): Promise<ChatMessageRecord>;
}
