# Panduan APK Android KamOjek

Aplikasi web **KamOjek** dibungkus menjadi APK Android universal menggunakan **Capacitor 7** (`appId: com.kamojek.app`, `appName: KamOjek`, `versionName: 1.0.0`, `versionCode: 1`).

---

## 1. Spesifikasi APK
- **Jenis:** APK universal tunggal (tanpa split ABI — aman untuk `arm64-v8a`, `armeabi-v7a`, maupun `x86_64`).
- **Minimum Android:** Android 7.0 (API `24`).
- **Target / Compile SDK:** API `35` (Android 15).
- **Nama file output CI:** `KamOjek-v1.0.0.apk`.
- **Tanda tangan:** **Debug-signed** untuk uji coba & install langsung (sideload), **bukan** build rilis Google Play Store.
- **Izin minimal:**
  - `INTERNET` & `ACCESS_NETWORK_STATE` — memuat peta OpenStreetMap, pencarian alamat Nominatim, rute OSRM, dan API backend opsional.
  - `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION` *(opsional)* — mendeteksi kota/titik jemput GPS secara otomatis (`android.hardware.location.gps` diset `required="false"`, sehingga aplikasi tetap berjalan penuh walau izin ditolak atau HP tanpa GPS).
- **Tautan eksternal:** tombol **WhatsApp**, **Facebook**, **Instagram**, dan **Telepon** otomatis dibuka oleh aplikasi terkait atau browser eksternal Android.

---

## 2. Cara Download APK dari GitHub Release
1. Buka repo GitHub **`alkencani/kamojek-driver`**.
2. Klik menu **Releases** di sisi kanan halaman repo.
3. Pilih rilis terbaru (mis. **KamOjek v1.0.0**).
4. Pada bagian **Assets**, klik **`KamOjek-v1.0.0.apk`** untuk mengunduh langsung ke HP atau komputer.

> Jika rilis belum muncul, jalankan workflow dulu lewat tab **Actions → Build KamOjek Android APK → Run workflow**.

---

## 3. Cara Menjalankan Workflow Build APK di GitHub Actions
1. Push seluruh kode (termasuk folder `android/` dan `.github/workflows/build-apk.yml`) ke GitHub.
2. Buka tab **Actions** di repo GitHub.
3. Pilih workflow **Build KamOjek Android APK**.
4. Klik **Run workflow** (tag default `v1.0.0`) lalu tunggu sampai selesai.
   - Workflow juga otomatis berjalan saat kamu push tag `v*` (contoh: `git tag v1.0.0 && git push origin v1.0.0`) atau saat membuat **Release** baru.
5. Setelah hijau:
   - APK tersedia di **Artifacts** pada halaman workflow run, dan
   - Otomatis terunggah ke **GitHub Releases** sebagai `KamOjek-v1.0.0.apk` (membuat release `v1.0.0` otomatis jika belum ada).

---

## 4. Cara Install di HP Android (Sideload)
1. Buka file **`KamOjek-v1.0.0.apk`** yang sudah diunduh.
2. Jika muncul peringatan keamanan *"Demi keamanan, ponsel tidak diizinkan menginstal aplikasi tidak dikenal"*, ketuk **Setelan** lalu aktifkan **Izinkan dari sumber ini** untuk browser/file manager kamu.
3. Kembali dan ketuk **Install**, lalu tunggu hingga selesai.
4. Buka ikon **KamOjek** dari layar utama HP.
5. Saat aplikasi meminta izin lokasi (GPS), pilih **Izinkan** untuk deteksi kota otomatis, atau **Tolak** untuk memilih kota secara manual.

---

## 5. Cara Build APK Secara Lokal
**Prasyarat:**
- Node.js **20+** (disarankan Node 22)
- **Java 21** (wajib untuk Capacitor 7 / Android Gradle Plugin 8.7.2)
- Android SDK (API 35) terpasang (`ANDROID_HOME` aktif)

**Perintah:**
```bash
npm install
npm run lint
npm run build
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
```
Hasil APK universal ada di:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## 6. Catatan Debug-Signed vs Rilis Play Store
- APK dari workflow ini memakai **debug keystore** bawaan Android Gradle sehingga bisa langsung di-install (sideload) di HP Android mana pun untuk pengujian.
- Untuk publikasi ke **Google Play Store** nantinya:
  - Gunakan **release keystore** pribadi (file `.jks` / `.keystore`).
  - **Jangan pernah commit keystore atau password-nya ke GitHub.** Simpan sebagai GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) saat membuat workflow rilis produksi.
  - Gunakan format **AAB** (`./gradlew bundleRelease`) untuk unggahan Play Store.
