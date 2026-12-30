import { EbookCategory, EbookItem } from '../types';

export const EBOOK_CATEGORIES: EbookCategory[] = [
  'Semua',
  'Desain',
  'Bisnis',
  'Tutorial',
  'Motivasi',
];

export const EBOOK_CATALOG: EbookItem[] = [
  {
    id: 'ebk-desain-01',
    title: 'Komposisi & Grid untuk Poster Modern',
    author: 'Tim Contoh Studio KamOj',
    category: 'Desain',
    pages: 84,
    formats: ['PDF', 'EPUB'],
    originalPrice: 75000,
    promoPrice: 49000,
    price: 49000,
    coverUrl: '/src/assets/images/kamoj_ebook_desain_grid_1798613496980.jpg',
    synopsis:
      'Panduan ringkas menyusun grid, jarak putih, dan kontras warna terbatas agar poster serta materi promosi terlihat tegas dan mudah dibaca di layar ponsel maupun media cetak.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Mengapa Poster Terlihat Penuh?',
        paragraphs: [
          'Sebagian besar desain pemula bukan kekurangan ornamen, melainkan kekurangan ruang kosong. Ketika seluruh bidang diisi teks dan hiasan, mata pembaca tidak tahu titik mana yang harus dilihat pertama kali.',
          'Mulailah dengan satu jangkar visual utama, satu judul singkat, dan satu informasi tindakan. Sisanya cukup diletakkan sebagai catatan pendukung yang lebih kecil dan tenang.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Aturan 3 Ukuran Huruf',
        paragraphs: [
          'Batasi teks pada tiga tingkatan: judul utama yang tegas, subjudul pendukung, dan keterangan teknis atau tanggal. Hindari menggabungkan lebih dari dua jenis huruf dalam satu poster.',
          'Kontras ukuran jauh lebih efektif daripada menambahkan garis tepi atau bayangan berlebihan.',
        ],
      },
      {
        pageLabel: 'Halaman 3 (Contoh)',
        heading: 'Latihan Tata Letak 10 Menit',
        paragraphs: [
          'Ambil satu materi promosi lama Anda. Hapus 40% elemen yang tidak mendesak, ratakan teks pada satu garis vertikal yang konsisten, lalu sisakan aksen warna merah hanya untuk tombol atau info penting.',
          'Catatan: Ini adalah cuplikan contoh fiktif untuk katalog Ebook KamOjek.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-desain-02',
    title: 'Dasar Warna & Bidang WPAP',
    author: 'Redaksi Contoh KamOj',
    category: 'Desain',
    pages: 96,
    formats: ['PDF', 'EPUB'],
    originalPrice: 89000,
    promoPrice: 59000,
    price: 59000,
    coverUrl: '/src/assets/images/kamoj_ebook_desain_wpap_1798613498122.jpg',
    synopsis:
      'Pengenalan membangun bidang geometris bersudut tegas dan menjaga keterbacaan wajah pada karya ilustrasi pop-art kontras tinggi.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Membaca Gelap dan Terang',
        paragraphs: [
          'Sebelum menentukan warna, ubah foto referensi menjadi hitam-putih. Identifikasi tiga tingkat utama: area cahaya paling terang, area tengah, dan bayangan tegas di sekitar mata, hidung, serta rahang.',
          'Jika struktur gelap-terang sudah kuat, kombinasi warna apa pun akan tetap terlihat rapi dan mudah dikenali.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Menjaga Garis Lurus Tetap Dinamis',
        paragraphs: [
          'Gunakan garis bersudut bervariasi agar potret tidak kaku. Area kecil seperti mata dan bibir membutuhkan potongan lebih rapat, sementara pakaian dan latar belakang bisa memakai bidang yang lebih lebar.',
          'Keseimbangan ukuran bidang membuat karya terasa hidup tanpa terlihat berantakan.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-bisnis-01',
    title: 'Menjual Karya Digital dari Nol',
    author: 'Penyusun Contoh KamOj',
    category: 'Bisnis',
    pages: 112,
    formats: ['PDF', 'EPUB'],
    originalPrice: 80000,
    promoPrice: 55000,
    price: 55000,
    coverUrl: '/src/assets/images/kamoj_ebook_bisnis_growth_1798613496888.jpg',
    synopsis:
      'Kerangka praktis menyiapkan katalog desain siap pakai, menyusun lisensi sederhana, menentukan harga Rupiah yang sehat, dan melayani pelanggan lokal secara rapi.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Pilih Satu Masalah Nyata',
        paragraphs: [
          'Produk digital yang cepat laku biasanya membantu usaha kecil menghemat waktu. Misalnya template menu warung, poster promo mingguan, atau paket stiker kemasan siap cetak.',
          'Daripada langsung membuat seratus karya acak, siapkan sepuluh karya terbaik yang rapi dan konsisten dalam satu tema.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Menentukan Harga Tanpa Tebak-Tebakan',
        paragraphs: [
          'Hitung waktu kerja, biaya alat, serta nilai guna bagi pembeli. Buat dua pilihan sederhana: paket file siap pakai yang ekonomis dan paket pesanan custom untuk kebutuhan khusus.',
          'Selalu cantumkan format file, ukuran, dan batas revisi sebelum pekerjaan dimulai.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-bisnis-02',
    title: 'Membangun Pelanggan Tetap UMKM',
    author: 'Tim Contoh Bisnis Lokal',
    category: 'Bisnis',
    pages: 78,
    formats: ['PDF', 'EPUB'],
    originalPrice: 69000,
    promoPrice: 45000,
    price: 45000,
    coverUrl: '/src/assets/images/kamoj_ebook_bisnis_network_1798613498693.jpg',
    synopsis:
      'Langkah sederhana menjaga komunikasi setelah transaksi, membangun kepercayaan lewat konsistensi layanan, dan mendorong rekomendasi dari mulut ke mulut.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Kesan Pertama Dimulai dari Balasan Chat',
        paragraphs: [
          'Pembeli lokal sering membandingkan kecepatan dan kejelasan jawaban. Siapkan pesan balasan ringkas yang menyebutkan harga, estimasi waktu pengerjaan, dan langkah pemesanan.',
          'Balasan yang sopan dan jelas sering kali lebih menentukan daripada diskon kecil.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Catatan Rapi, Pesanan Ulang Lebih Mudah',
        paragraphs: [
          'Simpan nama pelanggan, warna usaha, dan jenis file yang pernah dipesan. Saat mereka kembali bulan depan, proses kerja menjadi dua kali lebih cepat dan terasa profesional.',
          'Catatan: Cuplikan ini adalah data contoh untuk simulasi fitur Jual Ebook.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-tutorial-01',
    title: 'Panduan Praktis Pen Tool & Vektor',
    author: 'Mentor Contoh KamOj',
    category: 'Tutorial',
    pages: 90,
    formats: ['PDF', 'EPUB'],
    originalPrice: 79000,
    promoPrice: 52000,
    price: 52000,
    coverUrl: '/src/assets/images/kamoj_ebook_tutorial_vector_1798613499206.jpg',
    synopsis:
      'Latihan bertahap membuat kurva bersih dengan titik anchor seminimal mungkin, cocok bagi pemula yang ingin menguasai logo dan ilustrasi vektor rapi.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Sedikit Titik, Kurva Lebih Halus',
        paragraphs: [
          'Kesalahan paling umum saat menggambar vektor adalah meletakkan terlalu banyak titik di satu lengkungan. Hasilnya justru terlihat bergerigi dan sulit diedit kembali.',
          'Letakkan titik hanya di puncak lengkungan dan titik belok. Atur kelenturan garis lewat pegangan (handle) yang seimbang.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Menyiapkan File Siap Cetak',
        paragraphs: [
          'Sebelum mengirim file logo ke percetakan, ubah semua teks menjadi kurva/outline, periksa ketebalan garis terkecil, dan simpan salinan master tersendiri agar tetap bisa disunting.',
          'Sertakan versi PNG transparan untuk kebutuhan media sosial.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-tutorial-02',
    title: 'Alur Kerja Rapi dari Brief ke File Akhir',
    author: 'Studio Contoh Nusantara',
    category: 'Tutorial',
    pages: 64,
    formats: ['PDF'],
    originalPrice: 59000,
    promoPrice: 39000,
    price: 39000,
    svgCoverId: 'workflow',
    synopsis:
      'Checklist kerja desainer lepas mulai dari mencatat kebutuhan klien, penamaan folder versi revisi, hingga serah terima file tanpa bingung.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Tulis Ringkasan Sebelum Membuka Aplikasi',
        paragraphs: [
          'Lima menit mencatat ukuran, teks wajib, target penonton, dan deadline akan menghemat berjam-jam revisi yang tidak perlu.',
          'Gunakan satu format brief singkat yang selalu dikirim di awal setiap pesanan.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Aturan Penamaan File Anti Tertukar',
        paragraphs: [
          'Hindari nama seperti "logo-final-banget2". Gunakan pola sederhana: NamaKlien_Jenis_Tanggal_v01. Saat revisi bertambah, riwayat pekerjaan tetap rapi dan mudah dicari.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-motivasi-01',
    title: 'Disiplin Kecil untuk Kreator Sibuk',
    author: 'Penulis Contoh KamOj',
    category: 'Motivasi',
    pages: 72,
    formats: ['PDF', 'EPUB'],
    originalPrice: 55000,
    promoPrice: 35000,
    price: 35000,
    coverUrl: '/src/assets/images/kamoj_ebook_motivasi_horizon_1798613498245.jpg',
    synopsis:
      'Catatan ringan tentang menjaga konsistensi berkarya di sela pekerjaan harian dengan target kecil yang realistis dan bisa diulang setiap hari.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Selesai Lebih Baik daripada Menunggu Sempurna',
        paragraphs: [
          'Banyak ide bagus berhenti di kepala karena menunggu waktu luang yang panjang atau perangkat yang sempurna. Padahal kemajuan paling nyata datang dari tiga puluh menit kerja fokus yang diulang setiap hari.',
          'Tutup satu langkah kecil hari ini, lalu sempurnakan pada putaran berikutnya.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Istirahat adalah Bagian dari Ritme',
        paragraphs: [
          'Kelelahan membuat mata sulit melihat detail yang sebelumnya terasa jelas. Beri jeda sejenak sebelum menilai ulang hasil kerja Anda.',
          'Catatan: Teks ini adalah pratinjau contoh asli buatan aplikasi untuk simulasi baca.',
        ],
      },
    ],
    isSample: true,
  },
  {
    id: 'ebk-motivasi-02',
    title: 'Tetap Tenang Saat Menghadapi Revisi',
    author: 'Redaksi Contoh KamOj',
    category: 'Motivasi',
    pages: 68,
    formats: ['PDF', 'EPUB'],
    originalPrice: 58000,
    promoPrice: 38000,
    price: 38000,
    svgCoverId: 'ridge',
    synopsis:
      'Refleksi singkat bagi pekerja kreatif dan pelaku usaha agar menerima masukan klien dengan jernih tanpa kehilangan arah dan energi berkarya.',
    previewPages: [
      {
        pageLabel: 'Halaman 1 (Contoh)',
        heading: 'Masukan untuk Karya, Bukan untuk Diri Anda',
        paragraphs: [
          'Ketika klien meminta perubahan warna atau ukuran teks, mereka sedang berusaha mencocokkan pesan dengan pelanggan mereka sendiri. Pisahkan umpan balik profesional dari rasa tersinggung pribadi.',
          'Tanyakan tujuan di balik permintaan revisi agar Anda bisa menawarkan solusi yang lebih tepat.',
        ],
      },
      {
        pageLabel: 'Halaman 2 (Contoh)',
        heading: 'Menetapkan Batas yang Ramah',
        paragraphs: [
          'Kualitas hubungan kerja terjaga saat kedua pihak mengetahui aturan main sejak awal: berapa kali revisi, kapan waktu respon, dan bagaimana tambahan permintaan dihitung.',
        ],
      },
    ],
    isSample: true,
  },
];
