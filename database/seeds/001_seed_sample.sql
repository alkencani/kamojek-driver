-- KamOjek Sample Seed Data (NO passwords, NO secrets, safe to re-run)
-- Admin first account must be created separately via: npm run admin:create (reads env vars)

-- Default Indonesia + major regional tariffs (Motor, Mobil, Kurir, Food only)
INSERT INTO tariffs (region_code, region_name, service_type, base_fare, per_km_rate, min_fare, service_fee, is_active)
VALUES
  ('default', 'Default Indonesia', 'motor', 5000, 2400, 8000, 0, TRUE),
  ('default', 'Default Indonesia', 'mobil', 10000, 4500, 15000, 0, TRUE),
  ('default', 'Default Indonesia', 'kurir', 7000, 2500, 9000, 0, TRUE),
  ('default', 'Default Indonesia', 'food', 5000, 2200, 7000, 2000, TRUE),

  ('jakarta', 'Jakarta', 'motor', 6000, 2800, 10000, 0, TRUE),
  ('jakarta', 'Jakarta', 'mobil', 12000, 5000, 18000, 0, TRUE),
  ('jakarta', 'Jakarta', 'kurir', 8000, 2900, 12000, 0, TRUE),
  ('jakarta', 'Jakarta', 'food', 6000, 2500, 8000, 2000, TRUE),

  ('bandung', 'Bandung', 'motor', 5000, 2400, 8000, 0, TRUE),
  ('bandung', 'Bandung', 'mobil', 10000, 4500, 15000, 0, TRUE),
  ('bandung', 'Bandung', 'kurir', 7000, 2500, 9000, 0, TRUE),
  ('bandung', 'Bandung', 'food', 5000, 2200, 7000, 2000, TRUE),

  ('surabaya', 'Surabaya', 'motor', 5500, 2500, 9000, 0, TRUE),
  ('surabaya', 'Surabaya', 'mobil', 11000, 4700, 16000, 0, TRUE),
  ('surabaya', 'Surabaya', 'kurir', 7500, 2600, 10000, 0, TRUE),
  ('surabaya', 'Surabaya', 'food', 5500, 2300, 7500, 2000, TRUE),

  ('timika', 'Timika', 'motor', 6000, 2600, 8000, 0, TRUE),
  ('timika', 'Timika', 'mobil', 12000, 4800, 16000, 0, TRUE),
  ('timika', 'Timika', 'kurir', 8000, 2800, 10000, 0, TRUE),
  ('timika', 'Timika', 'food', 6000, 2400, 8000, 2000, TRUE)
ON CONFLICT (region_code, service_type) DO NOTHING;

-- Sample Promos
INSERT INTO promos (code, title, discount_percent, max_discount, min_order_amount, service_scope, valid_until, is_active)
VALUES
  ('KAMOJBARU', 'Diskon Pengguna Baru 20%', 20, 10000, 10000, 'semua', CURRENT_DATE + INTERVAL '90 days', TRUE),
  ('FOODHEMAT', 'Hemat Ongkir Food 15%', 15, 8000, 25000, 'food', CURRENT_DATE + INTERVAL '60 days', TRUE),
  ('KURIRCEPAT', 'Potongan Kirim Paket 10%', 10, 5000, 12000, 'kurir', CURRENT_DATE + INTERVAL '60 days', TRUE),
  ('DESAINKAMOJ', 'Promo Desain & Ebook 10%', 10, 25000, 35000, 'desain', CURRENT_DATE + INTERVAL '90 days', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Sample Products (desain, jasa, ebook)
INSERT INTO products (slug, product_type, category, title, description, price, price_max, file_format, page_count, estimated_days, is_sample, is_active)
VALUES
  ('wpap-potret-merah', 'desain', 'WPAP', 'WPAP Potret Kontras Merah (Contoh)', 'Ilustrasi gaya pop-art geometris hitam-putih-merah resolusi tinggi.', 85000, NULL, 'PNG, PDF, AI', NULL, NULL, TRUE, TRUE),
  ('poster-event-urban', 'desain', 'Poster', 'Poster Event Musik Urban (Contoh)', 'Template poster vertikal siap cetak ukuran A3.', 65000, NULL, 'PDF, PNG', NULL, NULL, TRUE, TRUE),
  ('vektor-logo-kopi', 'desain', 'Vektor', 'Ikon Vektor Kedai Kopi (Contoh)', 'Paket ikon vektor minimalis siap skalabilitas.', 55000, NULL, 'AI, EPS, SVG', NULL, NULL, TRUE, TRUE),
  ('stiker-pack-rider', 'desain', 'Stiker', 'Sticker Pack Rider Indonesia (Contoh)', 'Lembar stiker die-cut tema jalanan & komunitas.', 35000, NULL, 'PNG, PDF', NULL, NULL, TRUE, TRUE),
  ('jasa-logo-umkm', 'jasa', 'Logo', 'Jasa Desain Logo UMKM (Contoh)', 'Termasuk 2 konsep awal dan 2 kali revisi minor.', 150000, 350000, 'PNG, SVG, PDF', NULL, '3-5 hari kerja', TRUE, TRUE),
  ('jasa-poster-promo', 'jasa', 'Poster', 'Jasa Poster Promo & Banner (Contoh)', 'Desain promosi cetak atau feed media sosial.', 75000, 150000, 'PNG, PDF', NULL, '1-2 hari kerja', TRUE, TRUE),
  ('ebook-mulai-usaha-desain', 'ebook', 'Desain', 'Panduan Praktis Freelance Desain (Contoh)', 'Ebook contoh strategi menerima klien desain pertama.', 49000, NULL, 'PDF', 84, NULL, TRUE, TRUE),
  ('ebook-kelola-umkm-digital', 'ebook', 'Bisnis', 'Checklist UMKM Naik Kelas (Contoh)', 'Ebook contoh pencatatan, promo, dan layanan pelanggan.', 59000, NULL, 'PDF, EPUB', 96, NULL, TRUE, TRUE)
ON CONFLICT (slug) DO NOTHING;
