export type VehicleId = 'motor' | 'mobil' | 'kurir' | 'food';

export type PaymentMethod = 'qris' | 'tunai';

export type FoodPaymentMethod = 'tunai' | 'qris' | 'saldo';

export type PaymentStatus = 'unpaid' | 'paid_simulasi';

export type OrderStatus =
  | 'mencari'
  | 'menuju_jemput'
  | 'dalam_perjalanan'
  | 'selesai'
  | 'dibatalkan';

export type FoodOrderStatus =
  | 'diterima'
  | 'disiapkan'
  | 'diambil'
  | 'diantar'
  | 'selesai'
  | 'dibatalkan';

export type FoodCategory =
  | 'Semua'
  | 'Nasi'
  | 'Mie'
  | 'Ayam'
  | 'Seafood'
  | 'Kopi & Minuman'
  | 'Camilan'
  | 'Sehat';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category?: string;
}

export interface VehicleTariff {
  baseFare: number;
  perKmRate: number;
  minFare: number;
}

export type RegionTariffTable = Record<VehicleId, VehicleTariff>;

export interface RegionCity {
  id: string;
  name: string;
  province: string;
  center: Coordinates;
  platePrefix: string;
  radiusKm: number;
  suggestedPlaces: Place[];
  intercityRoutes: { from: string; to: string; distanceKm: number; estPrice: number }[];
  defaultTariffs?: Partial<RegionTariffTable>;
}

export interface VehicleOption {
  id: VehicleId;
  name: string;
  shortName: string;
  capacity: number;
  etaBaseMin: number;
  tagline: string;
  baseFare: number;
  perKmRate: number;
  minFare: number;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  rating: number;
  tripCount: number;
  hasPasskey: boolean;
  locationEnabled: boolean;
  onboardingDone: boolean;
  loggedIn: boolean;
}

export interface DriverOffer {
  id: string;
  driverName: string;
  rating: number;
  trips: number;
  vehicleModel: string;
  plateNumber: string;
  badge?: 'Tarif Anda' | 'Pengemudi Platinum';
  price: number;
  etaMin: number;
  avatarInitials: string;
  avatarColor: string;
  expiresAt: number;
  durationMs: number;
  status: 'active' | 'declined' | 'accepted' | 'expired';
}

export type ParcelSize = 'S' | 'M' | 'L';

export interface CourierDetails {
  dropMode: 'bangunan' | 'pintu';
  pickupPhotoNote: string;
  senderPhone: string;
  destPhotoNote: string;
  receiverPhone: string;
  extraStop: string;
  parcelSize: ParcelSize;
  tags: string[];
  comment: string;
}

export interface MenuItemVariant {
  label: string;
  extraPrice: number;
}

export interface FoodMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: Exclude<FoodCategory, 'Semua'>;
  image: string;
  popular?: boolean;
  variants?: MenuItemVariant[];
  spicyLevels?: string[];
}

export interface Restaurant {
  id: string;
  name: string;
  tagline: string;
  address: string;
  rating: number;
  reviews: number;
  etaMin: number;
  lat: number;
  lng: number;
  categories: Exclude<FoodCategory, 'Semua'>[];
  promo?: string;
  image: string;
  isOpen: boolean;
  menu: FoodMenuItem[];
}

export interface CartItem {
  cartKey: string;
  restaurantId: string;
  restaurantName: string;
  itemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  image: string;
  variantLabel?: string;
  spicyLevel?: string;
  note?: string;
}

export interface FoodOrder {
  id: string;
  createdAt: string;
  restaurantId: string;
  restaurantName: string;
  restaurantCoords: Coordinates;
  deliveryAddress: Place;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
  distanceKm: number;
  etaMin: number;
  paymentMethod: FoodPaymentMethod;
  paymentStatus?: PaymentStatus;
  status: FoodOrderStatus;
  regionName: string;
  driverName: string;
  driverVehicle: string;
  driverPlate: string;
  driverRating: number;
  note?: string;
}

export interface RideOrder {
  id: string;
  createdAt: string;
  vehicleId: VehicleId;
  vehicleName: string;
  pickup: Place;
  destination: Place;
  distanceKm: number;
  durationMin: number;
  fareOffered: number;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  status: OrderStatus;
  regionName?: string;
  driverName?: string;
  driverVehicle?: string;
  driverPlate?: string;
  driverRating?: number;
  cancelReason?: string;
  courier?: CourierDetails;
  isIntercity?: boolean;
  ratingGiven?: number;
  ratingTags?: string[];
  ratingComment?: string;
  ratedAt?: string;
}

export interface DriverReview {
  id: string;
  orderId: string;
  service: 'motor' | 'mobil' | 'kurir';
  driverId?: string;
  driverName: string;
  customerName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  comment: string;
  createdAt: string;
  hidden: boolean;
  editedByAdmin?: boolean;
  isSample: boolean;
}

export type DesignCategory = 'Semua' | 'WPAP' | 'Poster' | 'Vektor' | 'Stiker';

export type EbookCategory = 'Semua' | 'Desain' | 'Bisnis' | 'Tutorial' | 'Motivasi';

export type VideoCategory =
  | 'Semua'
  | 'Iklan/Promo'
  | 'Konten Sosmed'
  | 'Profil Usaha'
  | 'Animasi Logo';

export type DesignServiceType = 'logo' | 'poster' | 'wpap_custom' | 'konten_sosmed';

export type VideoServiceType =
  | 'video_iklan'
  | 'profil_usaha'
  | 'edit_sosmed'
  | 'animasi_logo';

export type DesignOrderKind =
  | 'jual_desain'
  | 'jasa_desain'
  | 'jual_ebook'
  | 'jual_video'
  | 'jasa_video';

export type DesignOrderStatus =
  | 'menunggu_konfirmasi'
  | 'diproses'
  | 'selesai'
  | 'dibatalkan';

export interface EbookPreviewPage {
  pageLabel: string;
  heading: string;
  paragraphs: string[];
}

export interface EbookItem {
  id: string;
  title: string;
  author: string;
  category: Exclude<EbookCategory, 'Semua'>;
  pages: number;
  formats: string[];
  price: number;
  originalPrice?: number;
  promoPrice?: number;
  synopsis: string;
  previewPages: EbookPreviewPage[];
  coverUrl?: string;
  svgCoverId?: 'workflow' | 'ridge';
  active?: boolean;
  isSample: true;
}

export interface DesignItem {
  id: string;
  title: string;
  category: Exclude<DesignCategory, 'Semua'>;
  price: number;
  originalPrice?: number;
  promoPrice?: number;
  description: string;
  formats: string[];
  resolutionNote: string;
  imageUrl?: string;
  stickerPackId?: 'jalanan' | 'ekspresi';
  aspect: 'portrait' | 'square';
  active?: boolean;
  isSample: true;
}

export interface DesignServicePackage {
  id: DesignServiceType | string;
  title: string;
  priceMin: number;
  priceMax: number;
  originalPriceMin?: number;
  originalPriceMax?: number;
  etaDays: string;
  description: string;
  deliverables: string;
  active?: boolean;
  isSample: true;
}

export type VideoArtVariant =
  | 'iklan_flash'
  | 'iklan_produk'
  | 'sosmed_reels'
  | 'sosmed_story'
  | 'profil_kantor'
  | 'profil_umkm'
  | 'logo_reveal'
  | 'logo_stinger';

export interface VideoItem {
  id: string;
  title: string;
  category: Exclude<VideoCategory, 'Semua'>;
  duration: string;
  resolution: string;
  formats: string[];
  price: number;
  originalPrice: number;
  promoPrice: number;
  description: string;
  artVariant: VideoArtVariant;
  sceneLabels: string[];
  active?: boolean;
  isSample: true;
}

export interface VideoServicePackage {
  id: VideoServiceType | string;
  title: string;
  priceMin: number;
  priceMax: number;
  originalPriceMin?: number;
  originalPriceMax?: number;
  etaDays: string;
  description: string;
  deliverables: string;
  active?: boolean;
  isSample: true;
}

export interface DesignOrder {
  id: string;
  kind: DesignOrderKind;
  createdAt: string;
  status: DesignOrderStatus;
  title: string;
  categoryLabel: string;
  priceLabel: string;
  numericPrice?: number;
  originalPrice?: number;
  discountPercent?: number;
  formats?: string[];
  duration?: string;
  customerName: string;
  contact: string;
  deadline?: string;
  notes: string;
  designItemId?: string;
  ebookId?: string;
  videoId?: string;
  pageCount?: number;
  serviceType?: DesignServiceType | VideoServiceType | string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  isSample: true;
}

export type AdminTab =
  | 'ringkasan'
  | 'order'
  | 'driver'
  | 'rating'
  | 'video'
  | 'jasa_video'
  | 'tarif'
  | 'promo'
  | 'tim_admin';

export type AdminSubRole =
  | 'Super Admin'
  | 'Admin Operasional'
  | 'Admin Keuangan'
  | 'Admin Support';

export interface AdminTeamMember {
  id: string;
  email: string;
  fullName: string;
  adminRole: AdminSubRole;
  isActive: boolean;
  isPrimarySuperAdmin: boolean;
  createdAt: string;
}

export type AdminUnifiedOrderStatus = 'baru' | 'diproses' | 'selesai' | 'dibatalkan';

export type AdminOrderService =
  | 'motor'
  | 'mobil'
  | 'kurir'
  | 'food'
  | 'jual_desain'
  | 'jasa_desain'
  | 'jual_ebook'
  | 'jual_video'
  | 'jasa_video';

export interface AdminSeedOrder {
  id: string;
  createdAt: string;
  service: Exclude<
    AdminOrderService,
    'jual_desain' | 'jasa_desain' | 'jual_ebook' | 'jual_video' | 'jasa_video'
  >;
  customerName: string;
  city: string;
  routeOrItem: string;
  driverName: string;
  amount: number;
  paymentMethod: string;
  status: AdminUnifiedOrderStatus;
  notes?: string;
  isSample: true;
}

export type AdminDriverStatus = 'online' | 'offline' | 'sibuk';

export interface AdminDriver {
  id: string;
  name: string;
  email?: string;
  vehicle: string;
  plate: string;
  rating: number;
  ratingOverride?: number | null;
  city: string;
  phone: string;
  status: AdminDriverStatus;
  isSample?: boolean;
}

export interface AdminPromo {
  id: string;
  code: string;
  title: string;
  discountPercent: number;
  services: AdminOrderService[];
  validUntil: string;
  active: boolean;
  isSample: true;
}

export type NotificationOrderType = 'ride' | 'food' | 'design';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  orderId?: string;
  orderType?: NotificationOrderType;
  serviceLabel?: string;
  statusLabel?: string;
  isSample?: boolean;
}

export type SidebarPage =
  | 'riwayat'
  | 'alamat'
  | 'notifikasi'
  | 'keselamatan'
  | 'pengaturan'
  | 'tarif'
  | 'dukungan'
  | 'antarkota'
  | 'kargo'
  | 'driver';

export type BookingStage =
  | 'home'
  | 'route_search'
  | 'fare_offer'
  | 'courier_map'
  | 'courier_details'
  | 'driver_bids'
  | 'active_trip'
  | 'food'
  | 'desain'
  | 'driver'
  | 'admin';

export type DriverTripStep = 'menuju_jemput' | 'tiba_di_jemput' | 'menuju_tujuan' | 'selesai';

export interface SimulatedDriverOrder {
  id: string;
  createdAt: string;
  service: 'motor' | 'mobil' | 'kurir';
  vehicleName: string;
  customerName: string;
  pickup: Place;
  destination: Place;
  distanceKm: number;
  fareOffered: number;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  notes?: string;
  status: 'menunggu' | 'diterima' | 'ditolak' | 'selesai';
  tripStep?: DriverTripStep;
  completedAt?: string;
  isSample: true;
}
