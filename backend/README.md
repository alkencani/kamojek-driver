# KamOjek Backend API (Node.js + TypeScript + PostgreSQL)

Fondasi backend asli untuk repo **alkencani/kamojek-driver**. Didesain terpisah rapi dari frontend (`server/` + `database/`), sehingga **mode preview simulasi lokal tetap berjalan penuh** ketika `VITE_API_URL` belum diisi.

---

## 1. Struktur Folder
- `database/migrations/001_init.sql` — Skema PostgreSQL (kompatibel PostgreSQL 14+, Neon, dan Supabase).
- `database/migrations/002_supabase_rls.sql` — Kebijakan Row Level Security (RLS) opsional khusus Supabase (menutup akses publik sembarangan).
- `database/seeds/001_seed_sample.sql` — Seed contoh (tarif, promo, produk desain/jasa/ebook) tanpa password atau secret.
- `server/` — Express API TypeScript, auth bcrypt + JWT, middleware peran (`customer`/`driver`/`admin`), validasi Zod, rate limiter, CORS dari env, SSE + polling status order, repository PostgreSQL & in-memory (untuk test).
- `src/lib/api.ts` — Client API opsional di frontend (aktif hanya bila `VITE_API_URL` diisi; token JWT disimpan di memori JS, tidak di `localStorage`).

---

## 2. Pilihan Database (Butuh Akun Bos)
Skema SQL ini standar PostgreSQL dan siap dipakai di:
1. **Supabase** (rekomendasi mudah untuk mulai: ada SQL Editor + opsi RLS di `002_supabase_rls.sql`).
2. **Neon** (Postgres serverless cepat, cocok untuk Node.js/Render/Railway/Fly.io).
3. **PostgreSQL lokal** (Docker / instalasi laptop).

---

## 3. Environment Variables (`.env`)
Salin `.env.example` menjadi `.env` (jangan pernah commit `.env`):
```bash
cp .env.example .env
```
Isi variabel berikut:
- `DATABASE_URL` — Connection string PostgreSQL dari Supabase/Neon/Postgres lokal.
- `JWT_SECRET` — Acak minimal 32 karakter (wajib di production).
- `PORT` — Default `4000`.
- `CORS_ORIGIN` — Daftar origin frontend yang diizinkan (pisahkan koma, mis. `http://localhost:3000,https://domain-anda.com`).
- `VITE_API_URL` — Kosongkan untuk mode simulasi preview; isi (mis. `http://localhost:4000`) saat frontend dihubungkan ke API nyata.
- `ADMIN1_EMAIL`, `ADMIN1_NAME`, `ADMIN1_PASSWORD` — Akun Super Admin utama yang otomatis di-upsert & diperbarui hash sandinya saat server start.
- `ADMIN2_EMAIL`, `ADMIN2_NAME`, `ADMIN2_PASSWORD` — Akun Admin kedua yang otomatis di-upsert & diperbarui hash sandinya saat server start.
- `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` — Fallback bila `ADMIN1_*` belum diatur, dan juga dipakai oleh `npm run admin:create`.

---

## 4. Cara Jalan Lokal
```bash
# 1. Jalankan migrasi SQL & seed contoh (membutuhkan DATABASE_URL aktif)
npm run db:migrate
npm run db:seed

# 2. Buat akun admin pertama dari env (tidak ada password hardcoded)
ADMIN_EMAIL=admin@kamojek.id ADMIN_NAME="Admin Utama" ADMIN_PASSWORD="GantiDenganPasswordKuat123!" npm run admin:create

# 3. Jalankan backend API
npm run server:dev
# atau production:
npm run server:start

# 4. Cek tanpa database eksternal (unit + integrasi test in-memory)
npm run test:backend
npm run typecheck:backend
```

Catatan: bila `DATABASE_URL` kosong di mode **development**, `npm run server:dev` otomatis memakai mode in-memory agar health check & uji coba API lokal tetap jalan. Di mode **production**, server wajib memakai `DATABASE_URL` dan `JWT_SECRET` minimal 32 karakter.

---

## 5. Daftar Endpoint Utama

### Publik / Health
- `GET /` — Menampilkan aplikasi web **KamOjek** (`dist/index.html` hasil build Vite; SPA fallback untuk semua route non-API).
- `GET /health` dan `GET /api/health` — Mengembalikan JSON health (`status: "ok"`, `nama: "KamOjek"`, `versi`, `database: "terhubung" | "belum_terhubung"`, `mode`, `webAvailable`, `waktu`). Jika `DATABASE_URL` belum diisi/gagal konek, status HTTP tetap `200` dengan `database: "belum_terhubung"` agar web tetap berjalan dalam mode simulasi.
- `GET /api/tariffs?region=jakarta` — Daftar tarif aktif (`motor`, `mobil`, `kurir`, `food`).
- `GET /api/products?type=desain|jasa|ebook` — Daftar produk aktif.
- `GET /api/promos` — Daftar promo aktif yang belum kedaluwarsa.
- Route `/api/*` yang tidak dikenal selalu mengembalikan `404` JSON Bahasa Indonesia (`{ "error": "Endpoint tidak ditemukan." }`).

### Auth (Rate-limited)
- `POST /api/auth/register` — Daftar akun `customer` atau `driver` (role `admin` diblokir dari registrasi publik).
- `POST /api/auth/login` — Login bcrypt + JWT `Authorization: Bearer <token>`.
- `GET /api/auth/me` — Info akun & profil driver saat ini.

### Order & Sinkronisasi Status (Customer / Driver / Admin)
- `POST /api/orders` — *(Customer)* Buat order baru; tarif/harga & diskon promo selalu dihitung ulang oleh server.
- `GET /api/orders` — Daftar order sesuai peran (customer: milik sendiri, driver: order yang ditangani, admin: semua).
- `GET /api/orders/:id` — Detail order + riwayat status + status pembayaran.
- `GET /api/orders/:id/status` — Endpoint ringan untuk polling status sinkron.
- `GET /api/orders/:id/stream` — Server-Sent Events (SSE) push status & chat real-time.
- `PATCH /api/orders/:id/status` — Update status berurutan (`baru` → `diterima` → `menuju_jemput` → `berjalan` → `selesai` / `dibatalkan`).
- `GET /api/orders/:id/messages` — Daftar pesan chat (hanya peserta order & admin).
- `POST /api/orders/:id/messages` — Kirim pesan chat (hanya peserta order & admin).

### Driver (`role = driver`)
- `GET /api/driver/profile` — Profil driver aktif.
- `PATCH /api/driver/status` — Ubah status `online` / `offline` / `sibuk` + koordinat GPS Indonesia.
- `GET /api/driver/orders/available` — Daftar order masuk yang cocok dengan kendaraan driver (`motor` → motor/kurir/food, `mobil` → mobil).
- `POST /api/driver/orders/:id/accept` — Terima order secara **atomik** (tidak bisa diambil dua driver; driver kedua mendapat `409 Conflict`).
- `POST /api/driver/orders/:id/reject` — Lewati order masuk.

### Admin (`role = admin`)
- `GET /api/admin/orders` — Semua order (filter `serviceType`, `status`, `limit`).
- `GET /api/admin/drivers` — Daftar driver (filter `city`, `status`).
- `PATCH /api/admin/drivers/:userId` — Verifikasi / ubah status / kota / kendaraan driver.
- `GET/POST/PUT/DELETE /api/admin/products` — Kelola produk desain, jasa, dan ebook.
- `GET/POST/PUT/DELETE /api/admin/promos` — Kelola promo.
- `GET/PUT /api/admin/tariffs` — Kelola tarif wilayah (`motor`, `mobil`, `kurir`, `food`).

---

## 6. Deploy ke Railway (Satu Service: Web + API via Dockerfile Node 22 LTS)
File konfigurasi **`railway.json`** (`builder: "DOCKERFILE"`) dan **`Dockerfile`** (multi-stage Node 22 LTS) sudah tersedia di root repo sehingga Railway tidak memakai Nixpacks (`node@26`) dan langsung membangun satu image yang melayani aplikasi web KamOjek (`GET /`) serta API (`/api/...`).

| Pengaturan Railway | Nilai |
| --- | --- |
| **Root Directory** | `/` (kosong / root repo) |
| **Builder** | `DOCKERFILE` (`Dockerfile` multi-stage Node 22 LTS, `npm ci --legacy-peer-deps`, `npm run build:prod`) |
| **Start Command** | `CMD ["node", "dist-server/index.js"]` *(listen di `0.0.0.0` dan `process.env.PORT`)* |
| **Healthcheck Path** | `/health` |
| **Domain** | Generate Domain di **Settings → Networking** Railway (otomatis diizinkan oleh same-origin CORS & `RAILWAY_PUBLIC_DOMAIN`) |

### Environment Variables di Railway
**Wajib saat menghubungkan database asli (Production penuh):**
- `NODE_ENV=production`
- `DATABASE_URL` — PostgreSQL connection string (mis. Railway Postgres, Supabase, atau Neon).
- `JWT_SECRET` — string acak minimal 32 karakter (wajib bila `DATABASE_URL` aktif).
- `CORS_ORIGIN` — opsional bila memakai domain terpisah (pisahkan koma, tanpa `*`). Untuk satu service Railway (domain sama), same-origin sudah diizinkan otomatis.

**Jika database belum terhubung (Mode Simulasi Preview):**
- Kosongkan `DATABASE_URL` (atau biarkan belum aktif): server **tetap jalan**, `GET /` menampilkan aplikasi web KamOjek dalam mode simulasi lokal, dan `GET /health` serta `GET /api/health` tetap mengembalikan HTTP `200` dengan `status: "ok"` dan `database: "belum_terhubung"`.
- `PORT` diatur otomatis oleh Railway (jangan di-hardcode).

### Cek Setelah Deploy
1. Buka `https://<domain-railway>/` → harus tampil aplikasi **KamOjek** (bukan error JSON `Endpoint tidak ditemukan`).
2. Buka `https://<domain-railway>/health` dan `https://<domain-railway>/api/health` → JSON `status: "ok"`, `nama: "KamOjek"`, `database: "terhubung"` atau `"belum_terhubung"`.
3. Buka `https://<domain-railway>/api/tidak-ada` → `404` JSON `{ "error": "Endpoint tidak ditemukan." }`.
4. Buka `https://<domain-railway>/#/admin` → masuk panel Admin terpisah.

---

## 7. Akses Panel Admin Terpisah (`#/admin`)
Panel Admin **disembunyikan sepenuhnya dari UI customer** — tidak ada tombol, link, atau menu Admin di beranda, sidebar, riwayat, Food, maupun Desain & Ebook.

- **Alamat akses admin:** buka URL aplikasi dengan hash route `#/admin` (contoh: `https://domain-anda.com/#/admin` atau `http://localhost:3000/#/admin`). Path `/admin` juga didukung karena server mengarahkan route non-API ke `dist/index.html`.
- **Mode Simulasi (saat `VITE_API_URL` kosong):** layar `#/admin` menampilkan login simulasi berlabel jelas *"Simulasi / Contoh — belum terhubung backend/auth nyata"* tanpa password/PIN hardcoded.
- **Mode Backend Nyata:** layar `#/admin` menampilkan form Email + Kata sandi yang memanggil `POST /api/admin/login` dan **hanya mengizinkan akun dengan `role = 'admin'`**. Token JWT disimpan strictly di memori JS (tidak di `localStorage`).
- **Keluar:** menekan tombol **Keluar** / **Keluar Admin** akan menghapus token dari memori & penyimpanan browser, lalu mengembalikan tampilan ke halaman **Login Admin** (`#/admin`) dan membutuhkan login ulang untuk masuk lagi.

---

## 8. Yang Masih Butuh Akun / Keputusan Bos Sebelum Go-Live
1. **Database hosted** (Supabase / Neon / PostgreSQL server).
2. **Hosting API Node.js** (Railway / Render / Fly.io / VPS / Cloud Run) + domain/HTTPS.
3. **Payment gateway** (Midtrans / Xendit) untuk pembayaran QRIS/transfer otomatis (tabel `payments` sudah siap tanpa menyimpan data kartu).
4. **OTP / SMS / Email** (verifikasi nomor HP & lupa password).
5. **Push notification** (Firebase Cloud Messaging) untuk bunyi order masuk di aplikasi driver Android saat layar mati.
6. **File storage** (S3 / Cloudflare R2 / Supabase Storage) untuk pengiriman file Desain & Ebook berbayar asli.
