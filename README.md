# KamOjek

Aplikasi pemesanan ojek motor, mobil, kurir, food, serta katalog desain & ebook untuk seluruh Indonesia dengan peta OpenStreetMap + Leaflet, tema Gelap/Terang, mode simulasi lokal, dan fondasi backend PostgreSQL opsional.

## Dokumentasi
- **Build & Install APK Android (Universal):** lihat [APK.md](./APK.md)
- **Backend API & Database PostgreSQL:** lihat [backend/README.md](./backend/README.md)

## Menjalankan Web Secara Lokal
```bash
npm install
npm run dev
```

## Build & Typecheck Web
```bash
npm run lint
npm run build
```

## Sinkronisasi Proyek Android (Capacitor)
```bash
npm run build
npm run cap:sync
```
