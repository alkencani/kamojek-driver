import {
  AdminDriver,
  AdminOrderService,
  AdminPromo,
  AdminSeedOrder,
  AdminUnifiedOrderStatus,
  DriverReview,
} from '../types';

export const DRIVER_RATING_TAGS = ['Ramah', 'Cepat', 'Aman', 'Bersih'] as const;

export const ADMIN_SERVICE_LABELS: Record<AdminOrderService, string> = {
  motor: 'Motor',
  mobil: 'Mobil',
  kurir: 'Kurir',
  food: 'Food',
  jual_desain: 'Jual Desain',
  jasa_desain: 'Jasa Desain',
  jual_ebook: 'Jual Ebook',
  jual_video: 'Jual Video',
  jasa_video: 'Jasa Video',
};

export const ADMIN_ORDER_STATUS_META: Record<
  AdminUnifiedOrderStatus,
  { label: string; className: string }
> = {
  baru: { label: 'Baru', className: 'text-amber-300' },
  diproses: { label: 'Diproses', className: 'text-[#FF8A92]' },
  selesai: { label: 'Selesai', className: 'text-emerald-400' },
  dibatalkan: { label: 'Dibatalkan', className: 'text-red-400' },
};

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

export const DEFAULT_ADMIN_SEED_ORDERS: AdminSeedOrder[] = [
  {
    id: 'MTR-204101',
    createdAt: hoursAgo(0.4),
    service: 'motor',
    customerName: 'Raka Pratama',
    city: 'Jakarta',
    routeOrItem: 'Stasiun Gambir → Kemang Raya',
    driverName: 'Andi Saputra',
    amount: 24000,
    paymentMethod: 'QRIS',
    status: 'baru',
    notes: 'Contoh order Motor — jemput pintu timur.',
    isSample: true,
  },
  {
    id: 'MTR-204088',
    createdAt: hoursAgo(2.1),
    service: 'motor',
    customerName: 'Siti Rahma',
    city: 'Bandung',
    routeOrItem: 'Dago Atas → Braga',
    driverName: 'Deni Kurniawan',
    amount: 16500,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
  {
    id: 'MBL-309212',
    createdAt: hoursAgo(0.8),
    service: 'mobil',
    customerName: 'Hendra Wijaya',
    city: 'Surabaya',
    routeOrItem: 'Tunjungan Plaza → Bandara Juanda',
    driverName: 'Budi Hartono',
    amount: 78000,
    paymentMethod: 'QRIS',
    status: 'diproses',
    notes: 'Contoh order Mobil — 2 koper kabin.',
    isSample: true,
  },
  {
    id: 'MBL-309195',
    createdAt: hoursAgo(4.5),
    service: 'mobil',
    customerName: 'Dewi Lestari',
    city: 'Yogyakarta',
    routeOrItem: 'Malioboro → Sleman City Hall',
    driverName: 'Rizky Hidayat',
    amount: 54000,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
  {
    id: 'KRR-412004',
    createdAt: hoursAgo(1.1),
    service: 'kurir',
    customerName: 'Toko Sinar Jaya',
    city: 'Medan',
    routeOrItem: 'Paket dokumen S · Medan Baru → Helvetia',
    driverName: 'Fajar Ramadhan',
    amount: 21000,
    paymentMethod: 'QRIS',
    status: 'diproses',
    notes: 'Contoh order Kurir — titip di resepsionis.',
    isSample: true,
  },
  {
    id: 'KRR-411990',
    createdAt: hoursAgo(6.0),
    service: 'kurir',
    customerName: 'Nadia Putri',
    city: 'Makassar',
    routeOrItem: 'Kaos ukuran M · Panakkukang → Losari',
    driverName: 'Arif Rahman',
    amount: 19500,
    paymentMethod: 'TUNAI',
    status: 'dibatalkan',
    notes: 'Contoh pembatalan penerima tidak di tempat.',
    isSample: true,
  },
  {
    id: 'KMF-518220',
    createdAt: hoursAgo(0.6),
    service: 'food',
    customerName: 'Yusuf Maulana',
    city: 'Denpasar',
    routeOrItem: 'Warung Nusantara · 2× Nasi Ayam Merah',
    driverName: 'Made Wirawan',
    amount: 61000,
    paymentMethod: 'QRIS',
    status: 'baru',
    notes: 'Contoh order Food — sambal dipisah.',
    isSample: true,
  },
  {
    id: 'KMF-518185',
    createdAt: hoursAgo(3.2),
    service: 'food',
    customerName: 'Clara Anggraini',
    city: 'Bandung',
    routeOrItem: 'Kopi Sudut Kota · 2× Es Kopi Susu',
    driverName: 'Deni Kurniawan',
    amount: 46000,
    paymentMethod: 'TUNAI',
    status: 'selesai',
    isSample: true,
  },
];

export const DEFAULT_ADMIN_DRIVERS: AdminDriver[] = [
  {
    id: 'drv-01',
    name: 'Andi Saputra',
    vehicle: 'Honda Vario 160 (Motor)',
    plate: 'B 4821 KMO',
    rating: 4.92,
    city: 'Jakarta',
    phone: '081210001001',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-02',
    name: 'Budi Hartono',
    vehicle: 'Toyota Avanza (Mobil)',
    plate: 'L 1932 KMJ',
    rating: 4.88,
    city: 'Surabaya',
    phone: '081210001002',
    status: 'sibuk',
    isSample: true,
  },
  {
    id: 'drv-03',
    name: 'Deni Kurniawan',
    vehicle: 'Yamaha NMAX (Motor)',
    plate: 'D 6104 KMO',
    rating: 4.95,
    city: 'Bandung',
    phone: '081210001003',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-04',
    name: 'Rizky Hidayat',
    vehicle: 'Daihatsu Xenia (Mobil)',
    plate: 'AB 1408 KMJ',
    rating: 4.85,
    city: 'Yogyakarta',
    phone: '081210001004',
    status: 'offline',
    isSample: true,
  },
  {
    id: 'drv-05',
    name: 'Fajar Ramadhan',
    vehicle: 'Honda Beat (Kurir/Motor)',
    plate: 'BK 3729 KMO',
    rating: 4.9,
    city: 'Medan',
    phone: '081210001005',
    status: 'sibuk',
    isSample: true,
  },
  {
    id: 'drv-06',
    name: 'Arif Rahman',
    vehicle: 'Honda Scoopy (Motor)',
    plate: 'DD 2841 KMO',
    rating: 4.87,
    city: 'Makassar',
    phone: '081210001006',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-07',
    name: 'Made Wirawan',
    vehicle: 'Yamaha Aerox (Food/Motor)',
    plate: 'DK 5520 KMO',
    rating: 4.96,
    city: 'Denpasar',
    phone: '081210001007',
    status: 'online',
    isSample: true,
  },
  {
    id: 'drv-08',
    name: 'Yohanes Tabuni',
    vehicle: 'Honda PCX (Motor)',
    plate: 'PA 7012 KMO',
    rating: 4.91,
    city: 'Timika',
    phone: '081210001008',
    status: 'offline',
    isSample: true,
  },
];

export const DEFAULT_ADMIN_PROMOS: AdminPromo[] = [
  {
    id: 'prm-01',
    code: 'KAMOJHEMAT',
    title: 'Hemat Perjalanan Harian',
    discountPercent: 15,
    services: ['motor', 'mobil'],
    validUntil: '2027-01-31',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-02',
    code: 'FOODSERU',
    title: 'Diskon Pesan Makan Lokal',
    discountPercent: 20,
    services: ['food'],
    validUntil: '2027-02-15',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-03',
    code: 'DESAIN15',
    title: 'Potongan Katalog Desain & Jasa',
    discountPercent: 15,
    services: ['jual_desain', 'jasa_desain'],
    validUntil: '2027-03-01',
    active: true,
    isSample: true,
  },
  {
    id: 'prm-04',
    code: 'EBOOK20',
    title: 'Promo Akhir Pekan Ebook',
    discountPercent: 20,
    services: ['jual_ebook'],
    validUntil: '2027-01-20',
    active: false,
    isSample: true,
  },
  {
    id: 'prm-05',
    code: 'VIDEO30',
    title: 'Diskon Template & Jasa Video',
    discountPercent: 30,
    services: ['jual_video', 'jasa_video'],
    validUntil: '2027-03-31',
    active: true,
    isSample: true,
  },
];

export const DEFAULT_ADMIN_REVIEWS: DriverReview[] = [
  {
    id: 'rev-01',
    orderId: 'MTR-204088',
    service: 'motor',
    driverId: 'drv-03',
    driverName: 'Deni Kurniawan',
    customerName: 'Siti Rahma',
    rating: 5,
    tags: ['Ramah', 'Cepat', 'Aman'],
    comment: 'Driver datang tepat waktu, helm bersih dan wangi, perjalanan lancar.',
    createdAt: hoursAgo(2.0),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-02',
    orderId: 'MBL-309195',
    service: 'mobil',
    driverId: 'drv-04',
    driverName: 'Rizky Hidayat',
    customerName: 'Dewi Lestari',
    rating: 5,
    tags: ['Bersih', 'Aman', 'Ramah'],
    comment: 'Mobil dingin dan nyaman, bantu angkat koper dengan sopan.',
    createdAt: hoursAgo(4.2),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-03',
    orderId: 'KRR-412004',
    service: 'kurir',
    driverId: 'drv-05',
    driverName: 'Fajar Ramadhan',
    customerName: 'Toko Sinar Jaya',
    rating: 4,
    tags: ['Cepat', 'Aman'],
    comment: 'Paket dokumen sampai ke resepsionis sesuai catatan dan aman.',
    createdAt: hoursAgo(0.9),
    hidden: false,
    isSample: true,
  },
  {
    id: 'rev-04',
    orderId: 'MTR-204101',
    service: 'motor',
    driverId: 'drv-01',
    driverName: 'Andi Saputra',
    customerName: 'Raka Pratama',
    rating: 5,
    tags: ['Ramah', 'Cepat', 'Bersih'],
    comment: 'Rute dipilih menghindari macet, sangat membantu saat jam sibuk.',
    createdAt: hoursAgo(0.3),
    hidden: false,
    isSample: true,
  },
];

/**
 * Hitung statistik ulasan yang terlihat (tidak disembunyikan admin) untuk seorang driver.
 */
export function getDriverReviewStats(driverName: string, reviews: DriverReview[]) {
  const key = driverName.trim().toLowerCase();
  const matching = reviews.filter(
    (r) => !r.hidden && r.driverName.trim().toLowerCase() === key
  );
  if (matching.length === 0) {
    return { count: 0, average: null as number | null };
  }
  const sum = matching.reduce((acc, r) => acc + r.rating, 0);
  return {
    count: matching.length,
    average: Number((sum / matching.length).toFixed(2)),
  };
}

/**
 * Rating tampil driver: utamakan override Admin jika ada, jika tidak pakai rata-rata ulasan
 * terlihat (atau fallback ke rating awal driver).
 */
export function getDriverDisplayedRating(
  driver: Pick<AdminDriver, 'name' | 'rating' | 'ratingOverride'>,
  reviews: DriverReview[]
): number {
  if (typeof driver.ratingOverride === 'number' && Number.isFinite(driver.ratingOverride)) {
    return Math.min(5, Math.max(1, Number(driver.ratingOverride.toFixed(2))));
  }
  const stats = getDriverReviewStats(driver.name, reviews);
  if (stats.average !== null) {
    return Number(((driver.rating + stats.average) / 2).toFixed(2));
  }
  return driver.rating;
}

