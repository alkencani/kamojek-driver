import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import {
  ADMIN_SERVICE_LABELS,
  DRIVER_RATING_TAGS,
} from '../data/admin';
import {
  AdminDriver,
  AdminDriverStatus,
  AdminOrderService,
  AdminPromo,
  DesignCategory,
  DesignItem,
  DesignServicePackage,
  DriverReview,
  EbookCategory,
  EbookItem,
  VideoCategory,
  VideoItem,
  VideoServicePackage,
} from '../types';
import { PromoBadge, resolvePromoPricing, resolveRangePromoPricing } from './PromoPrice';

const DESIGN_CATS: Exclude<DesignCategory, 'Semua'>[] = ['WPAP', 'Poster', 'Vektor', 'Stiker'];
const EBOOK_CATS: Exclude<EbookCategory, 'Semua'>[] = ['Desain', 'Bisnis', 'Tutorial', 'Motivasi'];
const VIDEO_CATS: Exclude<VideoCategory, 'Semua'>[] = [
  'Iklan/Promo',
  'Konten Sosmed',
  'Profil Usaha',
  'Animasi Logo',
];
const ALL_SERVICES: AdminOrderService[] = [
  'motor',
  'mobil',
  'kurir',
  'food',
  'jual_desain',
  'jasa_desain',
  'jual_ebook',
  'jual_video',
  'jasa_video',
];

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[1200] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[520px] max-h-[90dvh] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 flex flex-col overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] shrink-0">
          <div className="min-w-0">
            {subtitle && (
              <div className="text-[11px] font-medium text-white/50 truncate">{subtitle}</div>
            )}
            <h3 className="text-base font-extrabold text-white truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.09] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]';

const labelCls = 'block text-xs font-semibold text-white/80 mb-1';

export function ConfirmDeleteModal({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalFrame title={title} subtitle="Konfirmasi penghapusan" onClose={onCancel}>
      <p className="text-sm text-white/80 leading-relaxed mb-5">{message}</p>
      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 min-h-[46px] rounded-xl bg-[#2A2A2A] hover:bg-[#363636] text-sm font-bold text-white"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
        >
          Ya, Hapus
        </button>
      </div>
    </ModalFrame>
  );
}

export function DriverFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: AdminDriver | null;
  onClose: () => void;
  onSave: (driver: Omit<AdminDriver, 'id' | 'isSample'> & { id?: string }) => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [vehicle, setVehicle] = useState(initial?.vehicle || '');
  const [plate, setPlate] = useState(initial?.plate || '');
  const [city, setCity] = useState(initial?.city || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [rating, setRating] = useState(String(initial?.rating ?? 4.9));
  const [status, setStatus] = useState<AdminDriverStatus>(initial?.status || 'online');
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Nama driver wajib diisi.');
    if (!vehicle.trim()) return setErr('Kendaraan driver wajib diisi.');
    if (!city.trim()) return setErr('Kota operasi wajib diisi.');
    const numRating = Math.min(5, Math.max(1, Number(rating) || 4.8));
    onSave({
      id: initial?.id,
      name: name.trim(),
      vehicle: vehicle.trim(),
      plate: plate.trim() || '-',
      city: city.trim(),
      phone: phone.trim() || '-',
      rating: numRating,
      status,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Driver' : 'Tambah Driver Contoh'}
      subtitle="Simulasi lokal · data tersimpan di perangkat"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Nama driver *</label>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Raka Pratama" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Kendaraan *</label>
            <input className={inputCls} value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="Honda Vario 160 (Motor)" />
          </div>
          <div>
            <label className={labelCls}>Plat nomor</label>
            <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="B 4821 KMO" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Kota *</label>
            <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jakarta" />
          </div>
          <div>
            <label className={labelCls}>Kontak / HP</label>
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812..." />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Rating (1–5)</label>
            <input
              className={inputCls}
              type="number"
              step="0.01"
              min="1"
              max="5"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={inputCls}
              value={status}
              onChange={(e) => setStatus(e.target.value as AdminDriverStatus)}
            >
              <option value="online" className="bg-[#1A1A1A]">Online</option>
              <option value="sibuk" className="bg-[#1A1A1A]">Sibuk</option>
              <option value="offline" className="bg-[#1A1A1A]">Offline</option>
            </select>
          </div>
        </div>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white">
            Batal
          </button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white">
            Simpan Driver
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function DesignItemFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: DesignItem | null;
  onClose: () => void;
  onSave: (item: DesignItem) => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState<Exclude<DesignCategory, 'Semua'>>(initial?.category || 'Poster');
  const initialPricing = initial
    ? resolvePromoPricing(initial)
    : { originalPrice: 75000, effectivePrice: 50000 };
  const [originalPrice, setOriginalPrice] = useState(String(initialPricing.originalPrice));
  const [promoPrice, setPromoPrice] = useState(String(initialPricing.effectivePrice));
  const [formatsText, setFormatsText] = useState((initial?.formats || ['PNG', 'PDF']).join(', '));
  const [resolutionNote, setResolutionNote] = useState(initial?.resolutionNote || 'Contoh: 300 DPI siap cetak');
  const [description, setDescription] = useState(initial?.description || '');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const previewDiscount = resolvePromoPricing({
    price: Number(promoPrice) || 0,
    originalPrice: Number(originalPrice) || 0,
    promoPrice: Number(promoPrice) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numOrig = Number(originalPrice);
    const numPromo = Number(promoPrice);
    if (!title.trim()) return setErr('Judul desain wajib diisi.');
    if (Number.isNaN(numOrig) || numOrig < 0 || Number.isNaN(numPromo) || numPromo < 0) {
      return setErr('Harga asli dan harga promo harus berupa angka >= 0.');
    }
    if (numPromo > numOrig) {
      return setErr('Harga promo tidak boleh lebih besar dari harga asli.');
    }
    const formats = formatsText
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    onSave({
      id: initial?.id || `dsn-custom-${Date.now()}`,
      title: title.trim(),
      category,
      price: Math.round(numPromo),
      originalPrice: Math.round(numOrig),
      promoPrice: Math.round(numPromo),
      formats: formats.length ? formats : ['PNG'],
      resolutionNote: resolutionNote.trim() || 'Contoh: resolusi tinggi',
      description: description.trim() || 'Katalog contoh produk desain.',
      imageUrl: initial?.imageUrl,
      stickerPackId: initial?.stickerPackId,
      aspect: initial?.aspect || (category === 'WPAP' || category === 'Poster' ? 'portrait' : 'square'),
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Produk Desain' : 'Tambah Produk Desain'}
      subtitle="Terhubung ke katalog Jual Desain pengguna (lokal)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Judul desain *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Poster Minimalis Kopi" />
        </div>
        <div>
          <label className={labelCls}>Kategori</label>
          <select
            className={inputCls}
            value={category}
            onChange={(e) => setCategory(e.target.value as Exclude<DesignCategory, 'Semua'>)}
          >
            {DESIGN_CATS.map((c) => (
              <option key={c} value={c} className="bg-[#1A1A1A]">{c}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Asli (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Harga Promo (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={promoPrice} onChange={(e) => setPromoPrice(e.target.value)} />
          </div>
        </div>
        {previewDiscount.hasPromo && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#242424] border border-white/[0.06] text-xs">
            <span className="text-white/65">Pratinjau label diskon</span>
            <PromoBadge percent={previewDiscount.discountPercent} />
          </div>
        )}
        <div>
          <label className={labelCls}>Format file (pisahkan koma)</label>
          <input className={inputCls} value={formatsText} onChange={(e) => setFormatsText(e.target.value)} placeholder="PNG, PDF, AI" />
        </div>
        <div>
          <label className={labelCls}>Catatan spesifikasi</label>
          <input className={inputCls} value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Deskripsi singkat</label>
          <textarea className={`${inputCls} py-2.5 resize-none`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">Tampilkan di aplikasi pengguna (Aktif)</span>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 accent-[#E51E2B]" />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white">
            Batal
          </button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white">
            Simpan Produk
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function ServiceFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: DesignServicePackage | null;
  onClose: () => void;
  onSave: (pkg: DesignServicePackage) => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [originalPriceMin, setOriginalPriceMin] = useState(
    String(initial?.originalPriceMin ?? initial?.priceMin ?? 150000)
  );
  const [originalPriceMax, setOriginalPriceMax] = useState(
    String(initial?.originalPriceMax ?? initial?.priceMax ?? 400000)
  );
  const [priceMin, setPriceMin] = useState(String(initial?.priceMin ?? 100000));
  const [priceMax, setPriceMax] = useState(String(initial?.priceMax ?? 300000));
  const [etaDays, setEtaDays] = useState(initial?.etaDays || '2–3 hari');
  const [deliverables, setDeliverables] = useState(initial?.deliverables || 'Contoh: PNG & PDF');
  const [description, setDescription] = useState(initial?.description || '');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const rangePreview = resolveRangePromoPricing({
    priceMin: Number(priceMin) || 0,
    priceMax: Number(priceMax) || 0,
    originalPriceMin: Number(originalPriceMin) || 0,
    originalPriceMax: Number(originalPriceMax) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const min = Number(priceMin);
    const max = Number(priceMax);
    const oMin = Number(originalPriceMin);
    const oMax = Number(originalPriceMax);
    if (!title.trim()) return setErr('Nama paket jasa wajib diisi.');
    if (
      Number.isNaN(min) || min < 0 || Number.isNaN(max) || max < 0 ||
      Number.isNaN(oMin) || oMin < 0 || Number.isNaN(oMax) || oMax < 0
    ) {
      return setErr('Kisaran harga harus berupa angka >= 0.');
    }
    if (max < min || oMax < oMin) {
      return setErr('Harga maksimum tidak boleh lebih kecil dari minimum.');
    }
    if (min > oMin || max > oMax) {
      return setErr('Harga promo tidak boleh lebih besar dari harga asli.');
    }
    onSave({
      id: initial?.id || `svc-${Date.now()}`,
      title: title.trim(),
      priceMin: Math.round(min),
      priceMax: Math.round(max),
      originalPriceMin: Math.round(oMin),
      originalPriceMax: Math.round(oMax),
      etaDays: etaDays.trim() || '1–3 hari',
      deliverables: deliverables.trim() || 'Contoh: file digital',
      description: description.trim() || 'Paket jasa desain contoh.',
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Paket Jasa Desain' : 'Tambah Paket Jasa Desain'}
      subtitle="Terhubung ke form Jasa Desain pengguna (lokal)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Nama paket jasa *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Desain Kemasan" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Asli min (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={originalPriceMin} onChange={(e) => setOriginalPriceMin(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Harga Asli maks (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={originalPriceMax} onChange={(e) => setOriginalPriceMax(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Promo min (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Harga Promo maks (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} />
          </div>
        </div>
        {rangePreview.hasPromo && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#242424] border border-white/[0.06] text-xs">
            <span className="text-white/65">Pratinjau label diskon</span>
            <PromoBadge percent={rangePreview.discountPercent} />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Estimasi pengerjaan</label>
            <input className={inputCls} value={etaDays} onChange={(e) => setEtaDays(e.target.value)} placeholder="2–4 hari" />
          </div>
          <div>
            <label className={labelCls}>Hasil file contoh</label>
            <input className={inputCls} value={deliverables} onChange={(e) => setDeliverables(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Deskripsi singkat</label>
          <textarea className={`${inputCls} py-2.5 resize-none`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">Tampilkan di aplikasi pengguna (Aktif)</span>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 accent-[#E51E2B]" />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white">
            Batal
          </button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white">
            Simpan Paket
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function EbookFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: EbookItem | null;
  onClose: () => void;
  onSave: (ebook: EbookItem) => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [author, setAuthor] = useState(initial?.author || '');
  const [category, setCategory] = useState<Exclude<EbookCategory, 'Semua'>>(initial?.category || 'Desain');
  const [pages, setPages] = useState(String(initial?.pages ?? 60));
  const initialPricing = initial
    ? resolvePromoPricing(initial)
    : { originalPrice: 65000, effectivePrice: 45000 };
  const [originalPrice, setOriginalPrice] = useState(String(initialPricing.originalPrice));
  const [promoPrice, setPromoPrice] = useState(String(initialPricing.effectivePrice));
  const [formatsText, setFormatsText] = useState((initial?.formats || ['PDF', 'EPUB']).join(', '));
  const [synopsis, setSynopsis] = useState(initial?.synopsis || '');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const previewDiscount = resolvePromoPricing({
    price: Number(promoPrice) || 0,
    originalPrice: Number(originalPrice) || 0,
    promoPrice: Number(promoPrice) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numOrig = Number(originalPrice);
    const numPromo = Number(promoPrice);
    const numPages = Math.max(1, Number(pages) || 1);
    if (!title.trim()) return setErr('Judul ebook wajib diisi.');
    if (Number.isNaN(numOrig) || numOrig < 0 || Number.isNaN(numPromo) || numPromo < 0) {
      return setErr('Harga asli dan harga promo harus berupa angka >= 0.');
    }
    if (numPromo > numOrig) {
      return setErr('Harga promo tidak boleh lebih besar dari harga asli.');
    }
    const formats = formatsText
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    onSave({
      id: initial?.id || `ebk-custom-${Date.now()}`,
      title: title.trim(),
      author: author.trim() || 'Penulis Contoh KamOj',
      category,
      pages: Math.round(numPages),
      formats: formats.length ? formats : ['PDF'],
      price: Math.round(numPromo),
      originalPrice: Math.round(numOrig),
      promoPrice: Math.round(numPromo),
      synopsis: synopsis.trim() || 'Ringkasan contoh ebook yang ditambahkan dari panel admin.',
      previewPages: initial?.previewPages || [
        {
          pageLabel: 'Halaman 1 (Contoh)',
          heading: title.trim(),
          paragraphs: [
            'Ini adalah halaman pratinjau contoh yang dibuat otomatis untuk ebook baru dari panel Admin.',
          ],
        },
      ],
      coverUrl: initial?.coverUrl,
      svgCoverId: initial?.svgCoverId,
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Ebook' : 'Tambah Ebook Contoh'}
      subtitle="Terhubung ke katalog Jual Ebook pengguna (lokal)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Judul ebook *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Strategi Desain UMKM" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Penulis / penyusun contoh</label>
            <input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Kategori</label>
            <select
              className={inputCls}
              value={category}
              onChange={(e) => setCategory(e.target.value as Exclude<EbookCategory, 'Semua'>)}
            >
              {EBOOK_CATS.map((c) => (
                <option key={c} value={c} className="bg-[#1A1A1A]">{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Asli (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Harga Promo (Rp) *</label>
            <input className={inputCls} type="number" min="0" value={promoPrice} onChange={(e) => setPromoPrice(e.target.value)} />
          </div>
        </div>
        {previewDiscount.hasPromo && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#242424] border border-white/[0.06] text-xs">
            <span className="text-white/65">Pratinjau label diskon</span>
            <PromoBadge percent={previewDiscount.discountPercent} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Jumlah halaman</label>
            <input className={inputCls} type="number" min="1" value={pages} onChange={(e) => setPages(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Format (pisahkan koma)</label>
            <input className={inputCls} value={formatsText} onChange={(e) => setFormatsText(e.target.value)} placeholder="PDF, EPUB" />
          </div>
        </div>
        <div>
          <label className={labelCls}>Sinopsis singkat</label>
          <textarea className={`${inputCls} py-2.5 resize-none`} rows={3} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} />
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">Tampilkan di aplikasi pengguna (Aktif)</span>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 accent-[#E51E2B]" />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white">
            Batal
          </button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white">
            Simpan Ebook
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function PromoFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: AdminPromo | null;
  onClose: () => void;
  onSave: (promo: AdminPromo) => void;
}) {
  const [code, setCode] = useState(initial?.code || '');
  const [title, setTitle] = useState(initial?.title || '');
  const [discountPercent, setDiscountPercent] = useState(String(initial?.discountPercent ?? 10));
  const [services, setServices] = useState<AdminOrderService[]>(initial?.services || ['motor']);
  const [validUntil, setValidUntil] = useState(initial?.validUntil || '2027-03-31');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const toggleService = (svc: AdminOrderService) => {
    setServices((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const disc = Number(discountPercent);
    if (!code.trim()) return setErr('Kode promo wajib diisi.');
    if (!title.trim()) return setErr('Judul promo wajib diisi.');
    if (Number.isNaN(disc) || disc < 0 || disc > 100) {
      return setErr('Diskon (%) harus antara 0 hingga 100.');
    }
    if (services.length === 0) return setErr('Pilih minimal 1 layanan berlaku.');
    onSave({
      id: initial?.id || `prm-${Date.now()}`,
      code: code.trim().toUpperCase().replace(/\s+/g, ''),
      title: title.trim(),
      discountPercent: Math.round(disc),
      services,
      validUntil,
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Promo' : 'Tambah Promo Contoh'}
      subtitle="Simulasi lokal · belum terhubung checkout backend"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Kode promo *</label>
            <input className={`${inputCls} uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="HEMAT15" />
          </div>
          <div>
            <label className={labelCls}>Diskon (%) *</label>
            <input className={inputCls} type="number" min="0" max="100" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Judul promo *</label>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Diskon Akhir Bulan" />
        </div>
        <div>
          <label className={labelCls}>Masa berlaku</label>
          <input className={`${inputCls} [color-scheme:dark]`} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </div>
        <div>
          <span className={labelCls}>Layanan berlaku *</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {ALL_SERVICES.map((svc) => {
              const checked = services.includes(svc);
              return (
                <button
                  key={svc}
                  type="button"
                  onClick={() => toggleService(svc)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    checked
                      ? 'bg-[#E51E2B] text-white border-[#E51E2B]'
                      : 'bg-[#262626] text-white/75 border-white/[0.08]'
                  }`}
                >
                  {ADMIN_SERVICE_LABELS[svc]}
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">Status promo Aktif</span>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 accent-[#E51E2B]" />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white">
            Batal
          </button>
          <button type="submit" className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white">
            Simpan Promo
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function VideoItemFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: VideoItem | null;
  onClose: () => void;
  onSave: (video: VideoItem) => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState<Exclude<VideoCategory, 'Semua'>>(
    initial?.category || 'Iklan/Promo'
  );
  const [duration, setDuration] = useState(initial?.duration || '00:30');
  const [resolution, setResolution] = useState(initial?.resolution || '1080p');
  const [formatsText, setFormatsText] = useState((initial?.formats || ['MP4']).join(', '));
  const initialPricing = initial
    ? resolvePromoPricing(initial)
    : { originalPrice: 120000, effectivePrice: 85000 };
  const [originalPrice, setOriginalPrice] = useState(String(initialPricing.originalPrice));
  const [promoPrice, setPromoPrice] = useState(String(initialPricing.effectivePrice));
  const [description, setDescription] = useState(initial?.description || '');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const previewDiscount = resolvePromoPricing({
    price: Number(promoPrice) || 0,
    originalPrice: Number(originalPrice) || 0,
    promoPrice: Number(promoPrice) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numOrig = Number(originalPrice);
    const numPromo = Number(promoPrice);
    if (!title.trim()) return setErr('Judul video wajib diisi.');
    if (Number.isNaN(numOrig) || numOrig < 0 || Number.isNaN(numPromo) || numPromo < 0) {
      return setErr('Harga asli dan harga promo harus berupa angka >= 0.');
    }
    if (numPromo > numOrig) {
      return setErr('Harga promo tidak boleh lebih besar dari harga asli.');
    }
    const formats = formatsText
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const defaultVariant =
      category === 'Iklan/Promo'
        ? 'iklan_flash'
        : category === 'Konten Sosmed'
          ? 'sosmed_reels'
          : category === 'Profil Usaha'
            ? 'profil_umkm'
            : 'logo_reveal';
    onSave({
      id: initial?.id || `vid-custom-${Date.now()}`,
      title: title.trim(),
      category,
      duration: duration.trim() || '00:30',
      resolution: resolution.trim() || '1080p',
      formats: formats.length ? formats : ['MP4'],
      price: Math.round(numPromo),
      originalPrice: Math.round(numOrig),
      promoPrice: Math.round(numPromo),
      description: description.trim() || 'Video contoh siap pakai yang ditambahkan dari Admin.',
      artVariant: initial?.artVariant || defaultVariant,
      sceneLabels: initial?.sceneLabels || [
        'Adegan 1 · Pembuka visual (contoh)',
        'Adegan 2 · Sorotan utama & teks',
        'Adegan 3 · Penutup & ajakan aksi',
      ],
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Produk Video' : 'Tambah Produk Video'}
      subtitle="Terhubung ke katalog Jual Video pengguna (lokal)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Judul video *</label>
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Video Promo Kuliner 30 Detik"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Kategori</label>
            <select
              className={inputCls}
              value={category}
              onChange={(e) => setCategory(e.target.value as Exclude<VideoCategory, 'Semua'>)}
            >
              {VIDEO_CATS.map((c) => (
                <option key={c} value={c} className="bg-[#1A1A1A]">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Durasi contoh</label>
            <input
              className={inputCls}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="00:30"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Asli (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Harga Promo (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={promoPrice}
              onChange={(e) => setPromoPrice(e.target.value)}
            />
          </div>
        </div>
        {previewDiscount.hasPromo && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#242424] border border-white/[0.06] text-xs">
            <span className="text-white/65">Pratinjau label diskon</span>
            <PromoBadge percent={previewDiscount.discountPercent} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Resolusi contoh</label>
            <input
              className={inputCls}
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              placeholder="1080p / 4K"
            />
          </div>
          <div>
            <label className={labelCls}>Format (pisahkan koma)</label>
            <input
              className={inputCls}
              value={formatsText}
              onChange={(e) => setFormatsText(e.target.value)}
              placeholder="MP4, MOV"
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Deskripsi singkat</label>
          <textarea
            className={`${inputCls} py-2.5 resize-none`}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">
            Tampilkan di aplikasi pengguna (Aktif)
          </span>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="w-4 h-4 accent-[#E51E2B]"
          />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
          >
            Simpan Video
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function VideoServiceFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: VideoServicePackage | null;
  onClose: () => void;
  onSave: (pkg: VideoServicePackage) => void;
}) {
  const [title, setTitle] = useState(initial?.title || '');
  const [originalPriceMin, setOriginalPriceMin] = useState(
    String(initial?.originalPriceMin ?? initial?.priceMin ?? 250000)
  );
  const [originalPriceMax, setOriginalPriceMax] = useState(
    String(initial?.originalPriceMax ?? initial?.priceMax ?? 600000)
  );
  const [priceMin, setPriceMin] = useState(String(initial?.priceMin ?? 175000));
  const [priceMax, setPriceMax] = useState(String(initial?.priceMax ?? 420000));
  const [etaDays, setEtaDays] = useState(initial?.etaDays || '2–4 hari');
  const [deliverables, setDeliverables] = useState(
    initial?.deliverables || 'Contoh: MP4 1080p siap unggah'
  );
  const [description, setDescription] = useState(initial?.description || '');
  const [active, setActive] = useState(initial?.active !== false);
  const [err, setErr] = useState('');

  const rangePreview = resolveRangePromoPricing({
    priceMin: Number(priceMin) || 0,
    priceMax: Number(priceMax) || 0,
    originalPriceMin: Number(originalPriceMin) || 0,
    originalPriceMax: Number(originalPriceMax) || 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const min = Number(priceMin);
    const max = Number(priceMax);
    const oMin = Number(originalPriceMin);
    const oMax = Number(originalPriceMax);
    if (!title.trim()) return setErr('Nama paket jasa video wajib diisi.');
    if (
      Number.isNaN(min) || min < 0 || Number.isNaN(max) || max < 0 ||
      Number.isNaN(oMin) || oMin < 0 || Number.isNaN(oMax) || oMax < 0
    ) {
      return setErr('Kisaran harga harus berupa angka >= 0.');
    }
    if (max < min || oMax < oMin) {
      return setErr('Harga maksimum tidak boleh lebih kecil dari minimum.');
    }
    if (min > oMin || max > oMax) {
      return setErr('Harga promo tidak boleh lebih besar dari harga asli.');
    }
    onSave({
      id: initial?.id || `vsvc-${Date.now()}`,
      title: title.trim(),
      priceMin: Math.round(min),
      priceMax: Math.round(max),
      originalPriceMin: Math.round(oMin),
      originalPriceMax: Math.round(oMax),
      etaDays: etaDays.trim() || '2–4 hari',
      deliverables: deliverables.trim() || 'Contoh: MP4 1080p',
      description: description.trim() || 'Paket jasa video contoh.',
      active,
      isSample: true,
    });
  };

  return (
    <ModalFrame
      title={initial ? 'Edit Paket Jasa Video' : 'Tambah Paket Jasa Video'}
      subtitle="Terhubung ke form Jasa Video pengguna (lokal)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label className={labelCls}>Nama paket jasa video *</label>
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Video Iklan Produk"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Asli min (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={originalPriceMin}
              onChange={(e) => setOriginalPriceMin(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Harga Asli maks (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={originalPriceMax}
              onChange={(e) => setOriginalPriceMax(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Harga Promo min (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={priceMin}
              onChange={(e) => setPriceMin(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Harga Promo maks (Rp) *</label>
            <input
              className={inputCls}
              type="number"
              min="0"
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
            />
          </div>
        </div>
        {rangePreview.hasPromo && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#242424] border border-white/[0.06] text-xs">
            <span className="text-white/65">Pratinjau label diskon</span>
            <PromoBadge percent={rangePreview.discountPercent} />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Estimasi pengerjaan</label>
            <input
              className={inputCls}
              value={etaDays}
              onChange={(e) => setEtaDays(e.target.value)}
              placeholder="2–4 hari"
            />
          </div>
          <div>
            <label className={labelCls}>Hasil file contoh</label>
            <input
              className={inputCls}
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Deskripsi singkat</label>
          <textarea
            className={`${inputCls} py-2.5 resize-none`}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">
            Tampilkan di aplikasi pengguna (Aktif)
          </span>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="w-4 h-4 accent-[#E51E2B]"
          />
        </label>
        {err && <p className="text-xs text-[#FF6B74] font-medium">{err}</p>}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
          >
            Simpan Paket
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function ReviewFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial: DriverReview;
  onClose: () => void;
  onSave: (updated: DriverReview) => void;
}) {
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(initial.rating);
  const [tags, setTags] = useState<string[]>(initial.tags || []);
  const [comment, setComment] = useState(initial.comment || '');
  const [hidden, setHidden] = useState(Boolean(initial.hidden));

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...initial,
      rating,
      tags,
      comment: comment.trim(),
      hidden,
      editedByAdmin: true,
    });
  };

  return (
    <ModalFrame
      title={`Edit Ulasan · ${initial.orderId}`}
      subtitle={`Driver: ${initial.driverName} · Data contoh / simulasi lokal`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Rating Bintang (1–5)</label>
          <div className="flex items-center gap-2">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} bintang`}
                onClick={() => setRating(n)}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                  n <= rating
                    ? 'bg-[#2E1417] border-[#E51E2B]'
                    : 'bg-[#262626] border-white/[0.08]'
                }`}
              >
                <Star
                  className={`w-5 h-5 ${
                    n <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-white/30'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-extrabold text-white tabular-nums">
              {rating}/5
            </span>
          </div>
        </div>

        <div>
          <label className={labelCls}>Tag Cepat</label>
          <div className="flex flex-wrap gap-2">
            {DRIVER_RATING_TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-[#E51E2B] text-white border-[#E51E2B]'
                      : 'bg-[#262626] text-white/80 border-white/[0.08]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className={labelCls}>Isi Ulasan</label>
          <textarea
            className={`${inputCls} py-2.5 resize-none`}
            rows={3}
            maxLength={240}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Ulasan pelanggan..."
          />
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-[#242424] cursor-pointer">
          <span className="text-xs font-semibold text-white">
            Sembunyikan ulasan (kecualikan dari perhitungan rata-rata)
          </span>
          <input
            type="checkbox"
            checked={hidden}
            onChange={(e) => setHidden(e.target.checked)}
            className="w-4 h-4 accent-[#E51E2B]"
          />
        </label>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl bg-[#2A2A2A] text-sm font-bold text-white"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

