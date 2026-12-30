import {
  DesignCategory,
  DesignItem,
  DesignOrderStatus,
  DesignServicePackage,
} from '../types';

export const DESIGN_CATEGORIES: DesignCategory[] = [
  'Semua',
  'WPAP',
  'Poster',
  'Vektor',
  'Stiker',
];

export const DESIGN_STATUS_STEPS: {
  id: Exclude<DesignOrderStatus, 'dibatalkan'>;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'menunggu_konfirmasi',
    label: 'Menunggu konfirmasi',
    shortLabel: 'Menunggu',
    description: 'Pesanan tersimpan di perangkat (simulasi lokal).',
  },
  {
    id: 'diproses',
    label: 'Diproses',
    shortLabel: 'Diproses',
    description: 'Desainer menyiapkan file atau mengerjakan revisi (demo).',
  },
  {
    id: 'selesai',
    label: 'Selesai',
    shortLabel: 'Selesai',
    description: 'Pesanan contoh selesai. Belum terhubung pengiriman file backend.',
  },
];

export const DESIGN_CATALOG: DesignItem[] = [
  {
    id: 'dsn-wpap-01',
    title: 'WPAP Potret Urban Kacamata',
    category: 'WPAP',
    originalPrice: 110000,
    promoPrice: 75000,
    price: 75000,
    description:
      'Karya pop-art geometris contoh bernuansa hitam, putih, dan merah khas KamOj. Cocok untuk cetak kanvas, avatar profil, atau pajangan ruang kerja.',
    formats: ['PNG', 'PDF', 'AI'],
    resolutionNote: 'Contoh: 300 DPI · A3 & 4000×5333 px',
    imageUrl: '/src/assets/images/kamoj_design_wpap_portrait_1798613265293.jpg',
    aspect: 'portrait',
    isSample: true,
  },
  {
    id: 'dsn-wpap-02',
    title: 'WPAP Pengendara Klasik 42',
    category: 'WPAP',
    originalPrice: 125000,
    promoPrice: 85000,
    price: 85000,
    description:
      'Ilustrasi WPAP dinamis pengendara motor bernuansa balap merah-putih-hitam. Katalog contoh siap diganti dengan karya asli pemilik.',
    formats: ['PNG', 'PDF', 'EPS'],
    resolutionNote: 'Contoh: 300 DPI · A3 & file vektor',
    imageUrl: '/src/assets/images/kamoj_design_wpap_rider_1798613264091.jpg',
    aspect: 'portrait',
    isSample: true,
  },
  {
    id: 'dsn-poster-01',
    title: 'Poster Geometris Merah Brutalis',
    category: 'Poster',
    originalPrice: 89000,
    promoPrice: 60000,
    price: 60000,
    description:
      'Desain poster dinding gaya Swiss kontras tinggi dengan aksen lingkaran merah dan garis kecepatan putih. Cocok untuk dekorasi kafe atau studio.',
    formats: ['PDF', 'PNG', 'AI'],
    resolutionNote: 'Contoh: A2 & A3 siap cetak (CMYK)',
    imageUrl: '/src/assets/images/kamoj_design_poster_swiss_1798613265844.jpg',
    aspect: 'portrait',
    isSample: true,
  },
  {
    id: 'dsn-poster-02',
    title: 'Poster Tangga Halftone Editorial',
    category: 'Poster',
    originalPrice: 95000,
    promoPrice: 65000,
    price: 65000,
    description:
      'Poster monokrom halftone dengan sorotan lampu diagonal dan tebasan merah tegas. Data contoh untuk katalog Jual Desain KamOjek.',
    formats: ['PDF', 'PNG', 'EPS'],
    resolutionNote: 'Contoh: A2 & A3 resolusi cetak 300 DPI',
    imageUrl: '/src/assets/images/kamoj_design_poster_urban_1798613266527.jpg',
    aspect: 'portrait',
    isSample: true,
  },
  {
    id: 'dsn-vektor-01',
    title: 'Vektor Emblem Elang Heksagon',
    category: 'Vektor',
    originalPrice: 140000,
    promoPrice: 95000,
    price: 95000,
    description:
      'Maskot vektor simetris elang geometris dalam bingkai heksagon merah-putih. Ideal untuk referensi logo tim, komunitas, atau apparel.',
    formats: ['AI', 'EPS', 'SVG', 'PNG'],
    resolutionNote: 'Contoh: Vektor skalabel tanpa pecah',
    imageUrl: '/src/assets/images/kamoj_design_vektor_eagle_1798613265481.jpg',
    aspect: 'square',
    isSample: true,
  },
  {
    id: 'dsn-vektor-02',
    title: 'Vektor Simbol Petir Kompas',
    category: 'Vektor',
    originalPrice: 115000,
    promoPrice: 80000,
    price: 80000,
    description:
      'Ikon vektor minimalis gabungan bintang kompas dan sayap petir kecepatan. Cocok sebagai inspirasi identitas brand kurir atau olahraga.',
    formats: ['AI', 'EPS', 'SVG', 'PNG'],
    resolutionNote: 'Contoh: Vektor skalabel & PNG transparan',
    imageUrl: '/src/assets/images/kamoj_design_vektor_compass_1798613264488.jpg',
    aspect: 'square',
    isSample: true,
  },
  {
    id: 'dsn-stiker-01',
    title: 'Paket Stiker Jalanan Nusantara',
    category: 'Stiker',
    originalPrice: 60000,
    promoPrice: 40000,
    price: 40000,
    description:
      'Set contoh 6 stiker die-cut tema jalanan, helm, kompas, dan petir bergaya tinta hitam-putih-merah dengan garis potong siap cetak.',
    formats: ['PNG', 'PDF', 'SVG', 'EPS'],
    resolutionNote: 'Contoh: 6 stiker die-cut transparan + cutline',
    stickerPackId: 'jalanan',
    aspect: 'square',
    isSample: true,
  },
  {
    id: 'dsn-stiker-02',
    title: 'Paket Stiker Simbol & Kreatif',
    category: 'Stiker',
    originalPrice: 65000,
    promoPrice: 45000,
    price: 45000,
    description:
      'Set contoh 6 stiker die-cut bernuansa studio desain (pena vektor, kuas, bintang, kacamata, kopi, dan badge) untuk laptop atau helm.',
    formats: ['PNG', 'PDF', 'SVG', 'EPS'],
    resolutionNote: 'Contoh: 6 stiker die-cut siap cetak stiker vinyl',
    stickerPackId: 'ekspresi',
    aspect: 'square',
    isSample: true,
  },
];

export const DESIGN_SERVICE_PACKAGES: DesignServicePackage[] = [
  {
    id: 'logo',
    title: 'Logo',
    originalPriceMin: 220000,
    originalPriceMax: 650000,
    priceMin: 150000,
    priceMax: 500000,
    etaDays: '2–4 hari',
    description:
      'Pembuatan identitas logo orisinal untuk UMKM, komunitas, atau usaha baru di seluruh Indonesia.',
    deliverables: 'Contoh: PNG transparan, PDF, AI/EPS',
    isSample: true,
  },
  {
    id: 'poster',
    title: 'Poster',
    originalPriceMin: 110000,
    originalPriceMax: 280000,
    priceMin: 75000,
    priceMax: 200000,
    etaDays: '1–2 hari',
    description:
      'Desain poster promosi, acara, konser lokal, atau menu cetak dengan hierarki visual tajam.',
    deliverables: 'Contoh: PDF siap cetak & PNG HD',
    isSample: true,
  },
  {
    id: 'wpap_custom',
    title: 'WPAP custom',
    originalPriceMin: 175000,
    originalPriceMax: 480000,
    priceMin: 120000,
    priceMax: 350000,
    etaDays: '2–5 hari',
    description:
      'Ilustrasi potret geometris pop-art dari foto Anda dengan warna pilihan atau palet hitam-putih-merah.',
    deliverables: 'Contoh: PNG 300 DPI, PDF, file vektor',
    isSample: true,
  },
  {
    id: 'konten_sosmed',
    title: 'Konten Sosmed',
    originalPriceMin: 145000,
    originalPriceMax: 420000,
    priceMin: 100000,
    priceMax: 300000,
    etaDays: '1–3 hari',
    description:
      'Paket feed, story, atau carousel promosi yang rapi dan konsisten untuk Instagram, TikTok, atau WhatsApp.',
    deliverables: 'Contoh: 3–6 slide PNG rasio 1:1 / 4:5 / 9:16',
    isSample: true,
  },
];
