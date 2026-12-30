import {
  Coordinates,
  FoodCategory,
  FoodOrderStatus,
  Restaurant,
} from '../types';

export const FOOD_IMAGES = {
  nasi: '/src/assets/images/kamoj_food_nasi_1798610748736.jpg',
  mie: '/src/assets/images/kamoj_food_mie_1798610748687.jpg',
  seafood: '/src/assets/images/kamoj_food_seafood_1798610747690.jpg',
  kopi: '/src/assets/images/kamoj_food_kopi_1798610750272.jpg',
  ayam: '/src/assets/images/kamoj_food_ayam_1798610750406.jpg',
};

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Semua',
  'Nasi',
  'Mie',
  'Ayam',
  'Seafood',
  'Kopi & Minuman',
  'Camilan',
  'Sehat',
];

export const FOOD_SERVICE_FEE = 2000;

export const FOOD_STATUS_STEPS: {
  id: FoodOrderStatus;
  label: string;
  desc: string;
}[] = [
  { id: 'diterima', label: 'Diterima restoran', desc: 'Pesanan masuk & sedang dikonfirmasi' },
  { id: 'disiapkan', label: 'Sedang disiapkan', desc: 'Dapur restoran memasak pesanan Anda' },
  { id: 'diambil', label: 'Driver mengambil', desc: 'Driver KamOjek menjemput di restoran' },
  { id: 'diantar', label: 'Sedang diantar', desc: 'Driver menuju alamat pengantaran' },
  { id: 'selesai', label: 'Selesai', desc: 'Pesanan tiba. Selamat menikmati!' },
];

export const FOOD_SPICY_LEVELS = ['Tidak pedas', 'Sedang', 'Pedas', 'Extra pedas'];

/**
 * Generates sample Indonesian restaurants anchored around the user's active city/GPS
 * so distance, ETA, and regional ongkir work dynamically in every city across Indonesia.
 * Clearly labeled as demo/sample data in the Food UI.
 */
export function getRestaurantsForCity(
  regionId: string,
  cityName: string,
  center: Coordinates
): Restaurant[] {
  const safeCity = cityName && cityName !== 'Indonesia' ? cityName : 'Pusat Kota';
  const streetHint =
    regionId === 'jakarta'
      ? 'Jl. Sudirman'
      : regionId === 'bandung'
        ? 'Jl. Braga'
        : regionId === 'surabaya'
          ? 'Jl. Tunjungan'
          : regionId === 'yogyakarta'
            ? 'Jl. Malioboro'
            : regionId === 'denpasar'
              ? 'Jl. Sunset Road'
              : regionId === 'medan'
                ? 'Jl. Zainul Arifin'
                : regionId === 'makassar'
                  ? 'Jl. Pettarani'
                  : 'Jl. Protokol';

  return [
    {
      id: `resto-nasi-${regionId}`,
      name: `Warung Nusantara ${safeCity}`,
      tagline: 'Nasi goreng, rendang & lauk rumahan',
      address: `${streetHint} No. 12, ${safeCity}`,
      rating: 4.8,
      reviews: 642,
      etaMin: 20,
      lat: center.lat + 0.0085,
      lng: center.lng + 0.0062,
      categories: ['Nasi', 'Ayam', 'Sehat'],
      promo: 'Diskon 15% menu Nasi',
      image: FOOD_IMAGES.nasi,
      isOpen: true,
      menu: [
        {
          id: 'm-nasgor-spesial',
          name: 'Nasi Goreng Spesial Telur',
          description: 'Nasi goreng bumbu merah khas dengan suwiran ayam, telur mata sapi, dan acar.',
          price: 26000,
          category: 'Nasi',
          image: FOOD_IMAGES.nasi,
          popular: true,
          spicyLevels: FOOD_SPICY_LEVELS,
          variants: [
            { label: 'Porsi Reguler', extraPrice: 0 },
            { label: 'Porsi Jumbo', extraPrice: 8000 },
          ],
        },
        {
          id: 'm-nasi-ayam-lengkuas',
          name: 'Nasi Ayam Goreng Lengkuas',
          description: 'Ayam kampung goreng rempah lengkuas gurih, sambal bawang, dan lalapan.',
          price: 29000,
          category: 'Nasi',
          image: FOOD_IMAGES.ayam,
          popular: true,
          spicyLevels: FOOD_SPICY_LEVELS,
          variants: [
            { label: 'Dada', extraPrice: 0 },
            { label: 'Paha Atas', extraPrice: 2000 },
          ],
        },
        {
          id: 'm-sayur-bening',
          name: 'Paket Nasi Sehat & Tumis',
          description: 'Nasi merah hangat, tumis sayuran segar, tahu tempe bacem, dan ayam panggang.',
          price: 28000,
          category: 'Sehat',
          image: FOOD_IMAGES.nasi,
          variants: [
            { label: 'Nasi Putih', extraPrice: 0 },
            { label: 'Nasi Merah', extraPrice: 3000 },
          ],
        },
        {
          id: 'm-es-kopi-gula',
          name: 'Es Teh / Kopi Tubruk Gula Aren',
          description: 'Minuman pendamping makan siang segar dingin atau hangat.',
          price: 12000,
          category: 'Kopi & Minuman',
          image: FOOD_IMAGES.kopi,
          variants: [
            { label: 'Es Manis', extraPrice: 0 },
            { label: 'Hangat', extraPrice: 0 },
            { label: 'Less Sugar', extraPrice: 0 },
          ],
        },
      ],
    },
    {
      id: `resto-geprek-${regionId}`,
      name: `Ayam Geprek Bara ${safeCity}`,
      tagline: 'Ayam krispi sambal ulek dadakan',
      address: `${streetHint} No. 45, ${safeCity}`,
      rating: 4.9,
      reviews: 1210,
      etaMin: 18,
      lat: center.lat - 0.0055,
      lng: center.lng + 0.009,
      categories: ['Ayam', 'Nasi', 'Camilan'],
      promo: 'Gratis Es Teh tiap 2 paket',
      image: FOOD_IMAGES.ayam,
      isOpen: true,
      menu: [
        {
          id: 'm-geprek-ori',
          name: 'Paket Ayam Geprek Original',
          description: 'Ayam krispi renyah digeprek sambal rawit merah + nasi putih pulen.',
          price: 24000,
          category: 'Ayam',
          image: FOOD_IMAGES.ayam,
          popular: true,
          spicyLevels: ['Level 0', 'Level 1', 'Level 3', 'Level 5'],
          variants: [
            { label: 'Sambal Bawang', extraPrice: 0 },
            { label: 'Sambal Matah', extraPrice: 3000 },
            { label: 'Keju Leleh', extraPrice: 6000 },
          ],
        },
        {
          id: 'm-kulit-krispi',
          name: 'Kulit Ayam Krispi Pedas',
          description: 'Camilan kulit ayam goreng ekstra garing dengan taburan cabai.',
          price: 16000,
          category: 'Camilan',
          image: FOOD_IMAGES.ayam,
          spicyLevels: FOOD_SPICY_LEVELS,
        },
        {
          id: 'm-geprek-keluarga',
          name: 'Paket Hemat 3 Ayam + 3 Nasi',
          description: 'Pas untuk makan bareng keluarga atau teman kerja.',
          price: 68000,
          category: 'Ayam',
          image: FOOD_IMAGES.ayam,
          popular: true,
          spicyLevels: ['Campur', 'Sedang', 'Pedas'],
        },
      ],
    },
    {
      id: `resto-mie-${regionId}`,
      name: `Kedai Mie & Bakso Merah`,
      tagline: 'Mie pedas, bakso urat & kuah kaldu',
      address: `Kawasan Kuliner ${safeCity}`,
      rating: 4.7,
      reviews: 880,
      etaMin: 22,
      lat: center.lat + 0.011,
      lng: center.lng - 0.0045,
      categories: ['Mie', 'Camilan'],
      promo: 'Hemat Rp5.000 minimal Rp40rb',
      image: FOOD_IMAGES.mie,
      isOpen: true,
      menu: [
        {
          id: 'm-mie-bakso-urat',
          name: 'Mie Bakso Urat Pedas',
          description: 'Mie kenyal dengan 4 butir bakso urat sapi, pangsit rebus, dan kuah cabai.',
          price: 25000,
          category: 'Mie',
          image: FOOD_IMAGES.mie,
          popular: true,
          spicyLevels: FOOD_SPICY_LEVELS,
          variants: [
            { label: 'Mie Kecil', extraPrice: 0 },
            { label: 'Mie Lebar', extraPrice: 2000 },
            { label: 'Kwetiau', extraPrice: 2000 },
          ],
        },
        {
          id: 'm-mie-goreng-tek',
          name: 'Mie Goreng Tek-Tek Spesial',
          description: 'Mie goreng manis gurih dengan telur orak-arik, bakso, dan kerupuk.',
          price: 22000,
          category: 'Mie',
          image: FOOD_IMAGES.mie,
          spicyLevels: FOOD_SPICY_LEVELS,
        },
        {
          id: 'm-pangsit-goreng',
          name: 'Pangsit Goreng Isi Ayam (5 pcs)',
          description: 'Pangsit goreng renyah disajikan dengan saus sambal manis pedas.',
          price: 15000,
          category: 'Camilan',
          image: FOOD_IMAGES.mie,
        },
      ],
    },
    {
      id: `resto-seafood-${regionId}`,
      name: `Dapur Seafood Bakar ${safeCity}`,
      tagline: 'Udang, ikan & sate seafood sambal dabu',
      address: `${streetHint} No. 88, ${safeCity}`,
      rating: 4.85,
      reviews: 419,
      etaMin: 28,
      lat: center.lat - 0.0125,
      lng: center.lng - 0.0082,
      categories: ['Seafood', 'Nasi', 'Sehat'],
      promo: 'Free Sambal Spesial',
      image: FOOD_IMAGES.seafood,
      isOpen: true,
      menu: [
        {
          id: 'm-platter-bakar',
          name: 'Paket Udang & Sate Ikan Bakar',
          description: 'Udang windu bakar bumbu kecap manis + 2 tusuk sate ikan + sambal merah.',
          price: 48000,
          category: 'Seafood',
          image: FOOD_IMAGES.seafood,
          popular: true,
          spicyLevels: ['Tidak pedas', 'Sedang', 'Pedas'],
          variants: [
            { label: 'Sambal Merah', extraPrice: 0 },
            { label: 'Sambal Kecap', extraPrice: 0 },
            { label: 'Tambah Nasi', extraPrice: 6000 },
          ],
        },
        {
          id: 'm-cumi-lada',
          name: 'Cumi Saus Padang Pedas',
          description: 'Cumi segar dimasak saus padang kental kaya rempah.',
          price: 42000,
          category: 'Seafood',
          image: FOOD_IMAGES.seafood,
          spicyLevels: FOOD_SPICY_LEVELS,
        },
        {
          id: 'm-ikan-kuah-bening',
          name: 'Ikan Kuah Kuning Segar',
          description: 'Ikan laut segar kuah kunyit aromatik rendah minyak.',
          price: 39000,
          category: 'Sehat',
          image: FOOD_IMAGES.seafood,
        },
      ],
    },
    {
      id: `resto-kopi-${regionId}`,
      name: `Kopi Titik Merah`,
      tagline: 'Kopi susu aren, non-coffee & pastry',
      address: `Area Kafe ${safeCity}`,
      rating: 4.9,
      reviews: 954,
      etaMin: 15,
      lat: center.lat + 0.0042,
      lng: center.lng - 0.0075,
      categories: ['Kopi & Minuman', 'Camilan', 'Sehat'],
      promo: 'Beli 2 Es Kopi Rp34rb',
      image: FOOD_IMAGES.kopi,
      isOpen: true,
      menu: [
        {
          id: 'm-kopi-susu-aren',
          name: 'Es Kopi Susu Gula Aren',
          description: 'Double espresso robusta-arabika dipadu susu segar dan gula aren asli.',
          price: 19000,
          category: 'Kopi & Minuman',
          image: FOOD_IMAGES.kopi,
          popular: true,
          variants: [
            { label: 'Normal Sugar', extraPrice: 0 },
            { label: 'Less Sugar', extraPrice: 0 },
            { label: 'Oat Milk', extraPrice: 7000 },
          ],
        },
        {
          id: 'm-croissant-butter',
          name: 'Butter Croissant Hangat',
          description: 'Pastry berlapis renyah mentega, cocok teman ngopi pagi atau sore.',
          price: 18000,
          category: 'Camilan',
          image: FOOD_IMAGES.kopi,
          popular: true,
          variants: [
            { label: 'Original Butter', extraPrice: 0 },
            { label: 'Isi Cokelat', extraPrice: 4000 },
          ],
        },
        {
          id: 'm-matcha-cold',
          name: 'Cold Brew / Teh Herbal',
          description: 'Minuman rendah kalori dan menyegarkan tanpa pemanis berlebih.',
          price: 21000,
          category: 'Sehat',
          image: FOOD_IMAGES.kopi,
          variants: [
            { label: 'Cold Brew Hitam', extraPrice: 0 },
            { label: 'Teh Jahe Lemon', extraPrice: 0 },
          ],
        },
      ],
    },
    {
      id: `resto-sehat-${regionId}`,
      name: `Rumah Salad & Rice Bowl`,
      tagline: 'Menu seimbang harian & jus segar',
      address: `${streetHint} No. 27, ${safeCity}`,
      rating: 4.8,
      reviews: 312,
      etaMin: 19,
      lat: center.lat - 0.004,
      lng: center.lng - 0.011,
      categories: ['Sehat', 'Nasi', 'Kopi & Minuman'],
      image: FOOD_IMAGES.nasi,
      isOpen: true,
      menu: [
        {
          id: 'm-chicken-bowl',
          name: 'Grilled Chicken Rice Bowl',
          description: 'Dada ayam panggang bumbu lada hitam, telur rebus, dan nasi merah.',
          price: 32000,
          category: 'Sehat',
          image: FOOD_IMAGES.nasi,
          popular: true,
          variants: [
            { label: 'Nasi Merah', extraPrice: 0 },
            { label: 'Quinoa Mix', extraPrice: 8000 },
          ],
        },
        {
          id: 'm-jus-segar',
          name: 'Jus Buah Segar Tanpa Gula',
          description: 'Pilihan mangga, semangka, atau jeruk peras murni.',
          price: 16000,
          category: 'Kopi & Minuman',
          image: FOOD_IMAGES.kopi,
          variants: [
            { label: 'Mangga', extraPrice: 0 },
            { label: 'Jeruk Peras', extraPrice: 0 },
          ],
        },
      ],
    },
  ];
}
