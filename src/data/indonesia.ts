import {
  Coordinates,
  ParcelSize,
  Place,
  RegionCity,
  RegionTariffTable,
  VehicleId,
  VehicleOption,
} from '../types';
import { haversineKm } from '../utils/format';

// Geographic center of Indonesia for nationwide overview when GPS isn't granted yet
export const INDONESIA_CENTER: Coordinates = {
  lat: -2.5489,
  lng: 118.0149,
};

// Default Indonesia tariff table used whenever a city has no custom override
export const DEFAULT_INDONESIA_TARIFFS: RegionTariffTable = {
  motor: { baseFare: 5000, perKmRate: 2400, minFare: 8000 },
  mobil: { baseFare: 10000, perKmRate: 4500, minFare: 15000 },
  kurir: { baseFare: 7000, perKmRate: 2500, minFare: 9000 },
  food: { baseFare: 5000, perKmRate: 2200, minFare: 7000 },
};

export const VALID_VEHICLE_IDS: readonly VehicleId[] = ['motor', 'mobil', 'kurir', 'food'];

export function normalizeVehicleId(raw: unknown): VehicleId {
  if (raw === 'motor' || raw === 'mobil' || raw === 'kurir' || raw === 'food') {
    return raw;
  }
  const str = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (str.includes('kursi') || str.includes('mobil')) {
    return 'mobil';
  }
  return 'motor';
}

export function sanitizeTariffOverrides(
  raw: unknown
): Record<string, Partial<RegionTariffTable>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, Partial<RegionTariffTable>> = {};
  for (const [regionKey, table] of Object.entries(raw as Record<string, unknown>)) {
    if (!table || typeof table !== 'object') continue;
    const cleaned: Partial<RegionTariffTable> = {};
    for (const vid of VALID_VEHICLE_IDS) {
      const entry = (table as Record<string, unknown>)[vid];
      if (entry && typeof entry === 'object') {
        const t = entry as Record<string, unknown>;
        if (
          Number.isFinite(Number(t.baseFare)) &&
          Number.isFinite(Number(t.perKmRate)) &&
          Number.isFinite(Number(t.minFare))
        ) {
          cleaned[vid] = {
            baseFare: Math.max(0, Number(t.baseFare)),
            perKmRate: Math.max(0, Number(t.perKmRate)),
            minFare: Math.max(0, Number(t.minFare)),
          };
        }
      }
    }
    if (Object.keys(cleaned).length > 0) {
      result[regionKey] = cleaned;
    }
  }
  return result;
}

export const VEHICLE_OPTIONS: VehicleOption[] = [
  {
    id: 'motor',
    name: 'Motor',
    shortName: 'Motor',
    capacity: 1,
    etaBaseMin: 2,
    tagline: 'Tanpa macet, harga hemat',
    ...DEFAULT_INDONESIA_TARIFFS.motor,
  },
  {
    id: 'mobil',
    name: 'Mobil',
    shortName: 'Mobil',
    capacity: 4,
    etaBaseMin: 4,
    tagline: 'Tarif terjangkau & nyaman',
    ...DEFAULT_INDONESIA_TARIFFS.mobil,
  },
  {
    id: 'kurir',
    name: 'Kurir',
    shortName: 'Kurir',
    capacity: 1,
    etaBaseMin: 3,
    tagline: 'Kirim paket & jastip cepat',
    ...DEFAULT_INDONESIA_TARIFFS.kurir,
  },
  {
    id: 'food',
    name: 'Food',
    shortName: 'Food',
    capacity: 1,
    etaBaseMin: 18,
    tagline: 'Pesan makan & minum sekitar Anda',
    ...DEFAULT_INDONESIA_TARIFFS.food,
  },
];

// Supported regional presets across Indonesia — Timika is just one local option
export const INDONESIA_REGIONS: RegionCity[] = [
  {
    id: 'jakarta',
    name: 'Jakarta',
    province: 'DKI Jakarta',
    center: { lat: -6.2088, lng: 106.8456 },
    platePrefix: 'B',
    radiusKm: 45,
    defaultTariffs: {
      motor: { baseFare: 6000, perKmRate: 2800, minFare: 10000 },
      mobil: { baseFare: 12000, perKmRate: 5000, minFare: 18000 },
      kurir: { baseFare: 8000, perKmRate: 2900, minFare: 12000 },
    },
    suggestedPlaces: [
      { id: 'jkt-gambir', name: 'Stasiun Gambir', address: 'Gambir, Jakarta Pusat', lat: -6.1767, lng: 106.8306, category: 'Stasiun' },
      { id: 'jkt-gi', name: 'Grand Indonesia', address: 'Jl. M.H. Thamrin, Jakarta Pusat', lat: -6.1951, lng: 106.8204, category: 'Belanja' },
      { id: 'jkt-cgk', name: 'Bandara Soekarno-Hatta', address: 'Tangerang, Banten', lat: -6.1256, lng: 106.6559, category: 'Bandara' },
      { id: 'jkt-blokm', name: 'Blok M Plaza', address: 'Kebayoran Baru, Jakarta Selatan', lat: -6.2442, lng: 106.7985, category: 'Belanja' },
    ],
    intercityRoutes: [
      { from: 'Jakarta', to: 'Bogor', distanceKm: 55, estPrice: 180000 },
      { from: 'Jakarta', to: 'Bekasi', distanceKm: 28, estPrice: 95000 },
      { from: 'Jakarta', to: 'Depok', distanceKm: 32, estPrice: 105000 },
      { from: 'Jakarta', to: 'Tangerang', distanceKm: 30, estPrice: 100000 },
    ],
  },
  {
    id: 'bandung',
    name: 'Bandung',
    province: 'Jawa Barat',
    center: { lat: -6.9175, lng: 107.6191 },
    platePrefix: 'D',
    radiusKm: 35,
    defaultTariffs: {
      motor: { baseFare: 5000, perKmRate: 2400, minFare: 8000 },
      mobil: { baseFare: 10000, perKmRate: 4500, minFare: 15000 },
    },
    suggestedPlaces: [
      { id: 'bdg-stasiun', name: 'Stasiun Bandung', address: 'Jl. Kebon Kawung, Bandung', lat: -6.9126, lng: 107.6024, category: 'Stasiun' },
      { id: 'bdg-pvj', name: 'Paris Van Java', address: 'Sukajadi, Bandung', lat: -6.8898, lng: 107.5956, category: 'Belanja' },
      { id: 'bdg-paskal', name: '23 Paskal Shopping Center', address: 'Pasir Kaliki, Bandung', lat: -6.9145, lng: 107.5944, category: 'Belanja' },
      { id: 'bdg-leuwi', name: 'Terminal Bus Leuwipanjang', address: 'Bojongloa Kidul, Bandung', lat: -6.9465, lng: 107.5936, category: 'Terminal' },
    ],
    intercityRoutes: [
      { from: 'Bandung', to: 'Cimahi', distanceKm: 13, estPrice: 45000 },
      { from: 'Bandung', to: 'Lembang', distanceKm: 16, estPrice: 55000 },
      { from: 'Bandung', to: 'Jatinangor', distanceKm: 24, estPrice: 75000 },
      { from: 'Bandung', to: 'Jakarta', distanceKm: 150, estPrice: 420000 },
    ],
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    province: 'Jawa Timur',
    center: { lat: -7.2575, lng: 112.7521 },
    platePrefix: 'L',
    radiusKm: 40,
    defaultTariffs: {
      motor: { baseFare: 5000, perKmRate: 2400, minFare: 8000 },
      mobil: { baseFare: 10500, perKmRate: 4600, minFare: 16000 },
    },
    suggestedPlaces: [
      { id: 'sby-gubeng', name: 'Stasiun Surabaya Gubeng', address: 'Gubeng, Surabaya', lat: -7.2653, lng: 112.752, category: 'Stasiun' },
      { id: 'sby-tp', name: 'Tunjungan Plaza', address: 'Tegalsari, Surabaya', lat: -7.2623, lng: 112.7383, category: 'Belanja' },
      { id: 'sby-sub', name: 'Bandara Juanda', address: 'Sedati, Sidoarjo', lat: -7.3798, lng: 112.7869, category: 'Bandara' },
      { id: 'sby-bungurasih', name: 'Terminal Purabaya', address: 'Waru, Sidoarjo', lat: -7.3516, lng: 112.7248, category: 'Terminal' },
    ],
    intercityRoutes: [
      { from: 'Surabaya', to: 'Sidoarjo', distanceKm: 24, estPrice: 75000 },
      { from: 'Surabaya', to: 'Gresik', distanceKm: 22, estPrice: 70000 },
      { from: 'Surabaya', to: 'Malang', distanceKm: 92, estPrice: 280000 },
      { from: 'Surabaya', to: 'Mojokerto', distanceKm: 52, estPrice: 160000 },
    ],
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    province: 'DI Yogyakarta',
    center: { lat: -7.7956, lng: 110.3695 },
    platePrefix: 'AB',
    radiusKm: 30,
    defaultTariffs: {
      motor: { baseFare: 4500, perKmRate: 2200, minFare: 7000 },
      mobil: { baseFare: 9500, perKmRate: 4200, minFare: 14000 },
    },
    suggestedPlaces: [
      { id: 'jog-tugu', name: 'Stasiun Yogyakarta (Tugu)', address: 'Gedongtengen, Yogyakarta', lat: -7.7892, lng: 110.3636, category: 'Stasiun' },
      { id: 'jog-malioboro', name: 'Jl. Malioboro', address: 'Danurejan, Yogyakarta', lat: -7.7926, lng: 110.3658, category: 'Wisata' },
      { id: 'jog-ugm', name: 'Bundaran UGM', address: 'Bulaksumur, Sleman', lat: -7.7713, lng: 110.3775, category: 'Kampus' },
      { id: 'jog-ambarrukmo', name: 'Plaza Ambarrukmo', address: 'Depok, Sleman', lat: -7.7829, lng: 110.4012, category: 'Belanja' },
    ],
    intercityRoutes: [
      { from: 'Yogyakarta', to: 'Sleman', distanceKm: 12, estPrice: 40000 },
      { from: 'Yogyakarta', to: 'Bantul', distanceKm: 13, estPrice: 42000 },
      { from: 'Yogyakarta', to: 'Bandara YIA', distanceKm: 42, estPrice: 135000 },
      { from: 'Yogyakarta', to: 'Solo', distanceKm: 65, estPrice: 195000 },
    ],
  },
  {
    id: 'semarang',
    name: 'Semarang',
    province: 'Jawa Tengah',
    center: { lat: -6.9667, lng: 110.4167 },
    platePrefix: 'H',
    radiusKm: 35,
    suggestedPlaces: [
      { id: 'smg-tawang', name: 'Stasiun Semarang Tawang', address: 'Semarang Utara', lat: -6.9647, lng: 110.4281, category: 'Stasiun' },
      { id: 'smg-simpang5', name: 'Simpang Lima', address: 'Semarang Tengah', lat: -6.9904, lng: 110.4229, category: 'Ikon Kota' },
      { id: 'smg-srg', name: 'Bandara Ahmad Yani', address: 'Semarang Barat', lat: -6.9714, lng: 110.3741, category: 'Bandara' },
      { id: 'smg-paragon', name: 'Paragon City Mall', address: 'Jl. Pemuda, Semarang', lat: -6.9788, lng: 110.4168, category: 'Belanja' },
    ],
    intercityRoutes: [
      { from: 'Semarang', to: 'Ungaran', distanceKm: 20, estPrice: 65000 },
      { from: 'Semarang', to: 'Kendal', distanceKm: 30, estPrice: 95000 },
      { from: 'Semarang', to: 'Demak', distanceKm: 28, estPrice: 88000 },
      { from: 'Semarang', to: 'Salatiga', distanceKm: 48, estPrice: 150000 },
    ],
  },
  {
    id: 'medan',
    name: 'Medan',
    province: 'Sumatera Utara',
    center: { lat: 3.5952, lng: 98.6722 },
    platePrefix: 'BK',
    radiusKm: 35,
    suggestedPlaces: [
      { id: 'mdn-stasiun', name: 'Stasiun Medan', address: 'Medan Barat, Medan', lat: 3.5914, lng: 98.6808, category: 'Stasiun' },
      { id: 'mdn-sun', name: 'Sun Plaza Medan', address: 'Jl. KH Zainul Arifin, Medan', lat: 3.583, lng: 98.6716, category: 'Belanja' },
      { id: 'mdn-kno', name: 'Bandara Kualanamu', address: 'Deli Serdang, Sumut', lat: 3.6422, lng: 98.8853, category: 'Bandara' },
      { id: 'mdn-usu', name: 'Kampus USU', address: 'Padang Bulan, Medan', lat: 3.5625, lng: 98.6566, category: 'Kampus' },
    ],
    intercityRoutes: [
      { from: 'Medan', to: 'Binjai', distanceKm: 24, estPrice: 75000 },
      { from: 'Medan', to: 'Lubuk Pakam', distanceKm: 32, estPrice: 95000 },
      { from: 'Medan', to: 'Tebing Tinggi', distanceKm: 80, estPrice: 230000 },
      { from: 'Medan', to: 'Berastagi', distanceKm: 66, estPrice: 200000 },
    ],
  },
  {
    id: 'makassar',
    name: 'Makassar',
    province: 'Sulawesi Selatan',
    center: { lat: -5.1477, lng: 119.4327 },
    platePrefix: 'DD',
    radiusKm: 35,
    suggestedPlaces: [
      { id: 'mks-losari', name: 'Pantai Losari', address: 'Ujung Pandang, Makassar', lat: -5.1436, lng: 119.4079, category: 'Wisata' },
      { id: 'mks-upg', name: 'Bandara Sultan Hasanuddin', address: 'Maros, Sulawesi Selatan', lat: -5.0616, lng: 119.554, category: 'Bandara' },
      { id: 'mks-panakkukang', name: 'Mall Panakkukang', address: 'Panakkukang, Makassar', lat: -5.1558, lng: 119.4471, category: 'Belanja' },
      { id: 'mks-unhas', name: 'Universitas Hasanuddin', address: 'Tamalanrea, Makassar', lat: -5.1342, lng: 119.4878, category: 'Kampus' },
    ],
    intercityRoutes: [
      { from: 'Makassar', to: 'Gowa (Sungguminasa)', distanceKm: 13, estPrice: 42000 },
      { from: 'Makassar', to: 'Maros', distanceKm: 32, estPrice: 95000 },
      { from: 'Makassar', to: 'Takalar', distanceKm: 42, estPrice: 125000 },
      { from: 'Makassar', to: 'Pangkep', distanceKm: 52, estPrice: 155000 },
    ],
  },
  {
    id: 'denpasar',
    name: 'Denpasar / Bali',
    province: 'Bali',
    center: { lat: -8.6705, lng: 115.2126 },
    platePrefix: 'DK',
    radiusKm: 35,
    defaultTariffs: {
      motor: { baseFare: 5500, perKmRate: 2600, minFare: 9000 },
      mobil: { baseFare: 11000, perKmRate: 4800, minFare: 17000 },
    },
    suggestedPlaces: [
      { id: 'dps-ngurahrai', name: 'Bandara I Gusti Ngurah Rai', address: 'Tuban, Badung', lat: -8.7482, lng: 115.1675, category: 'Bandara' },
      { id: 'dps-kuta', name: 'Pantai Kuta', address: 'Kuta, Badung', lat: -8.7185, lng: 115.1686, category: 'Wisata' },
      { id: 'dps-renon', name: 'Lapangan Renon', address: 'Denpasar Timur', lat: -8.6702, lng: 115.2339, category: 'Ikon Kota' },
      { id: 'dps-beachwalk', name: 'Beachwalk Shopping Center', address: 'Jl. Pantai Kuta, Badung', lat: -8.7155, lng: 115.1695, category: 'Belanja' },
    ],
    intercityRoutes: [
      { from: 'Denpasar', to: 'Ubud', distanceKm: 27, estPrice: 90000 },
      { from: 'Denpasar', to: 'Canggu', distanceKm: 15, estPrice: 52000 },
      { from: 'Denpasar', to: 'Nusa Dua', distanceKm: 21, estPrice: 70000 },
      { from: 'Denpasar', to: 'Gianyar', distanceKm: 29, estPrice: 95000 },
    ],
  },
  {
    id: 'balikpapan',
    name: 'Balikpapan',
    province: 'Kalimantan Timur',
    center: { lat: -1.2379, lng: 116.8529 },
    platePrefix: 'KT',
    radiusKm: 35,
    suggestedPlaces: [
      { id: 'bpn-sepinggan', name: 'Bandara SAMS Sepinggan', address: 'Sepinggan, Balikpapan', lat: -1.2683, lng: 116.8945, category: 'Bandara' },
      { id: 'bpn-esb', name: 'E-Walk & Pentacity', address: 'BSB, Balikpapan Selatan', lat: -1.2738, lng: 116.8576, category: 'Belanja' },
      { id: 'bpn-kilo', name: 'Plaza Balikpapan', address: 'Jl. Jend. Sudirman, Balikpapan', lat: -1.2735, lng: 116.8315, category: 'Belanja' },
      { id: 'bpn-semayang', name: 'Pelabuhan Semayang', address: 'Balikpapan Kota', lat: -1.2737, lng: 116.8112, category: 'Pelabuhan' },
    ],
    intercityRoutes: [
      { from: 'Balikpapan', to: 'Samboja', distanceKm: 42, estPrice: 130000 },
      { from: 'Balikpapan', to: 'IKN Nusantara', distanceKm: 85, estPrice: 260000 },
      { from: 'Balikpapan', to: 'Samarinda', distanceKm: 115, estPrice: 340000 },
      { from: 'Balikpapan', to: 'Penajam', distanceKm: 28, estPrice: 88000 },
    ],
  },
  {
    id: 'jayapura',
    name: 'Jayapura',
    province: 'Papua',
    center: { lat: -2.5337, lng: 140.7181 },
    platePrefix: 'PA',
    radiusKm: 40,
    defaultTariffs: {
      motor: { baseFare: 6000, perKmRate: 2600, minFare: 9000 },
      mobil: { baseFare: 12000, perKmRate: 4900, minFare: 17000 },
    },
    suggestedPlaces: [
      { id: 'djj-sentani', name: 'Bandara Sentani', address: 'Sentani, Jayapura', lat: -2.5769, lng: 140.5164, category: 'Bandara' },
      { id: 'djj-mall', name: 'Mal Jayapura', address: 'Jl. Sam Ratulangi, Jayapura', lat: -2.5361, lng: 140.7126, category: 'Belanja' },
      { id: 'djj-abepura', name: 'Abepura', address: 'Distrik Abepura, Jayapura', lat: -2.6075, lng: 140.6694, category: 'Kawasan' },
      { id: 'djj-yautefa', name: 'Jembatan Youtefa', address: 'Teluk Youtefa, Jayapura', lat: -2.6021, lng: 140.7127, category: 'Ikon Kota' },
    ],
    intercityRoutes: [
      { from: 'Jayapura', to: 'Sentani', distanceKm: 35, estPrice: 110000 },
      { from: 'Jayapura', to: 'Abepura', distanceKm: 11, estPrice: 38000 },
      { from: 'Jayapura', to: 'Koya', distanceKm: 24, estPrice: 75000 },
      { from: 'Jayapura', to: 'Keerom', distanceKm: 52, estPrice: 165000 },
    ],
  },
  {
    id: 'timika',
    name: 'Timika',
    province: 'Papua Tengah',
    center: { lat: -4.5436, lng: 136.8895 },
    platePrefix: 'PA',
    radiusKm: 35,
    defaultTariffs: {
      motor: { baseFare: 6000, perKmRate: 2600, minFare: 8000 },
      mobil: { baseFare: 12000, perKmRate: 4800, minFare: 16000 },
      kurir: { baseFare: 8000, perKmRate: 2800, minFare: 10000 },
    },
    suggestedPlaces: [
      { id: 'tmk-bandara', name: 'Bandara Mozes Kilangin', address: 'Jl. Yos Sudarso, Mimika Baru, Timika', lat: -4.5283, lng: 136.8874, category: 'Bandara' },
      { id: 'tmk-pasar-lama', name: 'Pasar Lama Timika', address: 'Jl. Budi Utomo, Koperapoka, Timika', lat: -4.5504, lng: 136.8861, category: 'Pasar' },
      { id: 'tmk-rsud', name: 'RSUD Mimika', address: 'Jl. Yos Sudarso KM 4, Timika', lat: -4.5458, lng: 136.8732, category: 'Rumah Sakit' },
      { id: 'tmk-diana', name: 'Diana Shopping Center', address: 'Jl. Budi Utomo, Timika', lat: -4.5419, lng: 136.8936, category: 'Belanja' },
      { id: 'tmk-kuala-kencana', name: 'Kuala Kencana', address: 'Distrik Kuala Kencana, Mimika', lat: -4.4153, lng: 136.8669, category: 'Kota' },
      { id: 'tmk-pomako', name: 'Pelabuhan Pomako', address: 'Distrik Mimika Timur, Timika', lat: -4.6481, lng: 136.9355, category: 'Pelabuhan' },
    ],
    intercityRoutes: [
      { from: 'Timika', to: 'Kuala Kencana', distanceKm: 16, estPrice: 45000 },
      { from: 'Timika', to: 'Pelabuhan Pomako', distanceKm: 14, estPrice: 40000 },
      { from: 'Timika', to: 'Mapurujaya', distanceKm: 22, estPrice: 60000 },
      { from: 'Timika', to: 'SP5 / Iwaka', distanceKm: 13, estPrice: 35000 },
    ],
  },
];

// National default intercity sample when no specific region preset is active
export const DEFAULT_INTERCITY_ROUTES = [
  { from: 'Jakarta', to: 'Bandung', distanceKm: 150, estPrice: 420000 },
  { from: 'Surabaya', to: 'Malang', distanceKm: 92, estPrice: 280000 },
  { from: 'Yogyakarta', to: 'Solo', distanceKm: 65, estPrice: 195000 },
  { from: 'Denpasar', to: 'Ubud', distanceKm: 27, estPrice: 90000 },
];

export const PARCEL_SIZES: { id: ParcelSize; label: string; weight: string; extra: number }[] = [
  { id: 'S', label: 'S', weight: 'hingga 5 kg', extra: 0 },
  { id: 'M', label: 'M', weight: 'hingga 15 kg', extra: 5000 },
  { id: 'L', label: 'L', weight: 'hingga 20 kg', extra: 10000 },
];

export const COURIER_TAGS = [
  'Makanan',
  'Pakaian',
  'Paket',
  'Barang elektronik',
  'Dokumen',
  'Obat-obatan',
];

export const CANCEL_REASONS = [
  'Driver terlalu jauh',
  'Tarif tinggi',
  'Permintaan tidak disengaja',
  'Titik penjemputan atau destinasi salah',
  'Tidak ada tawaran dari driver',
  'Menemukan alternatif yang lebih baik',
];

// Nearby driver marker offsets around active pickup point
export const AMBIENT_DRIVERS: { id: string; dLat: number; dLng: number; heading: number }[] = [
  { id: 'drv-1', dLat: 0.0022, dLng: -0.0018, heading: 45 },
  { id: 'drv-2', dLat: -0.0019, dLng: 0.0025, heading: 140 },
  { id: 'drv-3', dLat: 0.0031, dLng: 0.0034, heading: 220 },
  { id: 'drv-4', dLat: -0.0028, dLng: -0.0031, heading: 300 },
  { id: 'drv-5', dLat: 0.0009, dLng: 0.0041, heading: 95 },
];

const NEUTRAL_DRIVER_PROFILES = [
  { name: 'Rizky A.', rating: 4.96, trips: 342, motor: 'Honda Beat 110', mobil: 'Toyota Avanza', num: '4821', initials: 'RA', color: '#2563EB', platinum: true },
  { name: 'Fadil M.', rating: 5.0, trips: 1009, motor: 'Honda Vario 125', mobil: 'Daihatsu Xenia', num: '3317', initials: 'FM', color: '#059669', platinum: false },
  { name: 'Deni S.', rating: 4.92, trips: 824, motor: 'Yamaha NMAX', mobil: 'Toyota Calya', num: '6190', initials: 'DS', color: '#7C3AED', platinum: false },
  { name: 'Bagas P.', rating: 4.89, trips: 418, motor: 'Honda Scoopy', mobil: 'Suzuki Ertiga', num: '2104', initials: 'BP', color: '#D97706', platinum: true },
];

export function getRegionById(regionId: string): RegionCity | null {
  if (!regionId || regionId === 'default') return null;
  return INDONESIA_REGIONS.find((r) => r.id === regionId) || null;
}

export function findNearestRegion(coords: Coordinates): RegionCity | null {
  let best: RegionCity | null = null;
  let bestDist = Infinity;
  for (const r of INDONESIA_REGIONS) {
    const d = haversineKm(coords, r.center);
    if (d <= r.radiusKm && d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

export function getEffectiveTariffTable(
  regionId: string,
  overrides: Record<string, Partial<RegionTariffTable>> = {}
): RegionTariffTable {
  const region = getRegionById(regionId);
  const baseDefaults = DEFAULT_INDONESIA_TARIFFS;
  const presetOverrides = region?.defaultTariffs || {};
  const userDefaultOverrides = overrides.default || {};
  const userRegionOverrides = overrides[regionId] || {};

  const result = {} as RegionTariffTable;
  (Object.keys(baseDefaults) as VehicleId[]).forEach((vid) => {
    result[vid] = {
      ...baseDefaults[vid],
      ...(presetOverrides[vid] || {}),
      ...(userDefaultOverrides[vid] || {}),
      ...(userRegionOverrides[vid] || {}),
    };
  });
  return result;
}

export function getSimulatedDriverPool(regionId: string) {
  const region = getRegionById(regionId);
  const prefix = region?.platePrefix || 'ID';
  const suffix = regionId === 'jakarta' ? 'KJ' : regionId === 'timika' ? 'MJ' : 'KM';
  return NEUTRAL_DRIVER_PROFILES.map((d) => ({
    name: d.name,
    rating: d.rating,
    trips: d.trips,
    motor: d.motor,
    mobil: d.mobil,
    plate: `${prefix} ${d.num} ${suffix}`,
    initials: d.initials,
    color: d.color,
    platinum: d.platinum,
  }));
}

export function calculateRecommendedFare(
  vehicleId: VehicleId,
  distanceKm: number,
  parcelExtra = 0,
  tariffTable: RegionTariffTable = DEFAULT_INDONESIA_TARIFFS
): number {
  const tariff = tariffTable[vehicleId] || DEFAULT_INDONESIA_TARIFFS.motor;
  const billedKm = Math.max(0.8, distanceKm);
  const raw = tariff.baseFare + billedKm * tariff.perKmRate + parcelExtra;
  return Math.max(tariff.minFare, Math.round(raw / 100) * 100);
}

export function estimateDurationMinutes(distanceKm: number, vehicleId: VehicleId): number {
  const avgSpeedKmh = vehicleId === 'mobil' ? 28 : 32;
  return Math.max(3, Math.round((Math.max(0.8, distanceKm) / avgSpeedKmh) * 60));
}
