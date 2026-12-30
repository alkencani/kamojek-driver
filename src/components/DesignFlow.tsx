import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  X,
  ChevronRight,
  Calendar,
  Phone,
  FileText,
  BookOpen,
  ChevronLeft,
  Play,
  Film,
} from 'lucide-react';
import {
  DESIGN_CATALOG,
  DESIGN_CATEGORIES,
  DESIGN_SERVICE_PACKAGES,
  DESIGN_STATUS_STEPS,
} from '../data/design';
import { EBOOK_CATALOG, EBOOK_CATEGORIES } from '../data/ebooks';
import {
  VIDEO_CATALOG,
  VIDEO_CATEGORIES,
  VIDEO_SERVICE_PACKAGES,
} from '../data/videos';
import {
  DesignCategory,
  DesignItem,
  DesignOrder,
  DesignOrderStatus,
  DesignServicePackage,
  DesignServiceType,
  EbookCategory,
  EbookItem,
  PaymentMethod,
  UserProfile,
  VideoCategory,
  VideoItem,
  VideoServicePackage,
} from '../types';
import { formatRupiah, formatShortDate } from '../utils/format';
import { DesignArtworkPreview } from './DesignArtworks';
import { EbookCoverPreview } from './EbookArtworks';
import { VideoArtworkPreview, VideoPreviewModal } from './VideoArtworks';
import { QrisPaymentModal } from './QrisPaymentModal';
import {
  PromoPriceBlock,
  ServicePromoRange,
  resolvePromoPricing,
} from './PromoPrice';

export type DesignTab = 'jual' | 'jasa' | 'ebook' | 'video' | 'jasa_video' | 'pesanan';

interface DesignFlowProps {
  user: UserProfile;
  designOrders: DesignOrder[];
  designCatalog?: DesignItem[];
  designServices?: DesignServicePackage[];
  ebookCatalog?: EbookItem[];
  videoCatalog?: VideoItem[];
  videoServices?: VideoServicePackage[];
  initialTab?: DesignTab;
  onClose: () => void;
  onCreateDesignOrder: (order: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>) => DesignOrder;
  onAdvanceDesignOrderStatus: (orderId: string, nextStatus: DesignOrderStatus) => void;
  onCancelDesignOrder: (orderId: string) => void;
  onTriggerToast: (title: string, body?: string) => void;
}

function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextStatus(status: DesignOrderStatus): Exclude<DesignOrderStatus, 'dibatalkan'> | null {
  if (status === 'menunggu_konfirmasi') return 'diproses';
  if (status === 'diproses') return 'selesai';
  return null;
}

function getStatusLabel(status: DesignOrderStatus): string {
  if (status === 'dibatalkan') return 'Dibatalkan';
  return DESIGN_STATUS_STEPS.find((s) => s.id === status)?.label || status;
}

function getStatusColor(status: DesignOrderStatus): string {
  if (status === 'selesai') return 'text-emerald-400';
  if (status === 'dibatalkan') return 'text-red-400';
  if (status === 'diproses') return 'text-[#FF8A92]';
  return 'text-amber-300';
}

function getOrderKindLabel(kind: DesignOrder['kind']): string {
  if (kind === 'jual_video') return 'Jual Video';
  if (kind === 'jasa_video') return 'Jasa Video';
  if (kind === 'jual_ebook') return 'Jual Ebook';
  if (kind === 'jasa_desain') return 'Jasa Desain';
  return 'Jual Desain';
}

export function DesignFlow({
  user,
  designOrders,
  designCatalog,
  designServices,
  ebookCatalog,
  videoCatalog,
  videoServices,
  initialTab = 'jual',
  onClose,
  onCreateDesignOrder,
  onAdvanceDesignOrderStatus,
  onCancelDesignOrder,
  onTriggerToast,
}: DesignFlowProps) {
  const [activeTab, setActiveTab] = useState<DesignTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<DesignCategory>('Semua');
  const [selectedEbookCategory, setSelectedEbookCategory] = useState<EbookCategory>('Semua');
  const [selectedVideoCategory, setSelectedVideoCategory] = useState<VideoCategory>('Semua');

  const visibleDesignItems = useMemo(
    () => (designCatalog ?? DESIGN_CATALOG).filter((item) => item.active !== false),
    [designCatalog]
  );
  const visibleServices = useMemo(
    () => (designServices ?? DESIGN_SERVICE_PACKAGES).filter((pkg) => pkg.active !== false),
    [designServices]
  );
  const visibleEbooks = useMemo(
    () => (ebookCatalog ?? EBOOK_CATALOG).filter((item) => item.active !== false),
    [ebookCatalog]
  );
  const visibleVideos = useMemo(
    () => (videoCatalog ?? VIDEO_CATALOG).filter((item) => item.active !== false),
    [videoCatalog]
  );
  const visibleVideoServices = useMemo(
    () => (videoServices ?? VIDEO_SERVICE_PACKAGES).filter((pkg) => pkg.active !== false),
    [videoServices]
  );

  // Purchase modal for "Jual Desain"
  const [selectedItem, setSelectedItem] = useState<DesignItem | null>(null);
  const [buyerName, setBuyerName] = useState(user.name || '');
  const [buyerContact, setBuyerContact] = useState(user.phone || '');
  const [buyerNote, setBuyerNote] = useState('');

  // Ebook reader & purchase modals for "Jual Ebook"
  const [previewingEbook, setPreviewingEbook] = useState<EbookItem | null>(null);
  const [previewPageIdx, setPreviewPageIdx] = useState(0);
  const [buyingEbook, setBuyingEbook] = useState<EbookItem | null>(null);
  const [ebookBuyerName, setEbookBuyerName] = useState(user.name || '');
  const [ebookBuyerContact, setEbookBuyerContact] = useState(user.phone || '');
  const [ebookBuyerNote, setEbookBuyerNote] = useState('');

  // Video player & purchase modals for "Jual Video"
  const [previewingVideo, setPreviewingVideo] = useState<VideoItem | null>(null);
  const [buyingVideo, setBuyingVideo] = useState<VideoItem | null>(null);
  const [videoBuyerName, setVideoBuyerName] = useState(user.name || '');
  const [videoBuyerContact, setVideoBuyerContact] = useState(user.phone || '');
  const [videoBuyerNote, setVideoBuyerNote] = useState('');

  // Custom service form for "Jasa Video"
  const [videoServiceType, setVideoServiceType] = useState<string>(
    visibleVideoServices[0]?.id || 'video_iklan'
  );
  const [vidCustName, setVidCustName] = useState(user.name || '');
  const [vidBrief, setVidBrief] = useState('');
  const [vidDeadline, setVidDeadline] = useState('');
  const [vidContact, setVidContact] = useState(user.phone || '');
  const [vidFormErrors, setVidFormErrors] = useState<Record<string, string>>({});

  // Order detail viewer (after ordering or from history)
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);

  // Custom service form for "Jasa Desain"
  const [serviceType, setServiceType] = useState<DesignServiceType | string>(
    visibleServices[0]?.id || 'logo'
  );
  const [customerName, setCustomerName] = useState(user.name || '');
  const [brief, setBrief] = useState('');
  const [deadline, setDeadline] = useState('');
  const [contact, setContact] = useState(user.phone || '');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Simulasi pembayaran QRIS / Tunai untuk Desain, Ebook & Video
  const [creativePaymentMethod, setCreativePaymentMethod] = useState<PaymentMethod>('qris');
  const [pendingQrisCheckout, setPendingQrisCheckout] = useState<{
    title: string;
    subtitle: string;
    amount: number;
    amountNote?: string;
    referenceCode: string;
    payload: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>;
    onAfterCreate?: () => void;
  } | null>(null);

  const filteredCatalog = useMemo(() => {
    if (selectedCategory === 'Semua') return visibleDesignItems;
    return visibleDesignItems.filter((item) => item.category === selectedCategory);
  }, [selectedCategory, visibleDesignItems]);

  const filteredEbooks = useMemo(() => {
    if (selectedEbookCategory === 'Semua') return visibleEbooks;
    return visibleEbooks.filter((item) => item.category === selectedEbookCategory);
  }, [selectedEbookCategory, visibleEbooks]);

  const filteredVideos = useMemo(() => {
    if (selectedVideoCategory === 'Semua') return visibleVideos;
    return visibleVideos.filter((item) => item.category === selectedVideoCategory);
  }, [selectedVideoCategory, visibleVideos]);

  const activeOrdersCount = useMemo(
    () =>
      designOrders.filter(
        (o) => o.status === 'menunggu_konfirmasi' || o.status === 'diproses'
      ).length,
    [designOrders]
  );

  const viewingOrder = useMemo(
    () => designOrders.find((o) => o.id === viewingOrderId) || null,
    [designOrders, viewingOrderId]
  );

  const selectedServiceObj = useMemo(
    () =>
      visibleServices.find((p) => p.id === serviceType) ||
      visibleServices[0] ||
      DESIGN_SERVICE_PACKAGES[0],
    [serviceType, visibleServices]
  );

  const selectedVideoServiceObj = useMemo(
    () =>
      visibleVideoServices.find((p) => p.id === videoServiceType) ||
      visibleVideoServices[0] ||
      VIDEO_SERVICE_PACKAGES[0],
    [videoServiceType, visibleVideoServices]
  );

  const handleOpenBuyModal = (item: DesignItem) => {
    setSelectedItem(item);
    setBuyerNote('');
    if (!buyerName && user.name) setBuyerName(user.name);
    if (!buyerContact && user.phone) setBuyerContact(user.phone);
  };

  const finalizeCreativeOrder = (
    payload: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>,
    onAfterCreate?: () => void
  ) => {
    const created = onCreateDesignOrder(payload);
    onAfterCreate?.();
    setViewingOrderId(created.id);
    setActiveTab('pesanan');
  };

  const triggerCreativeCheckout = (params: {
    title: string;
    subtitle: string;
    amount: number;
    amountNote?: string;
    refPrefix: string;
    payload: Omit<DesignOrder, 'id' | 'createdAt' | 'status' | 'isSample'>;
    onAfterCreate?: () => void;
  }) => {
    if (creativePaymentMethod === 'qris' && params.amount > 0) {
      setPendingQrisCheckout({
        title: params.title,
        subtitle: params.subtitle,
        amount: params.amount,
        amountNote: params.amountNote,
        referenceCode: `${params.refPrefix}-${Date.now().toString().slice(-6)}`,
        payload: { ...params.payload, paymentMethod: 'qris', paymentStatus: 'paid_simulasi' },
        onAfterCreate: params.onAfterCreate,
      });
      return;
    }
    finalizeCreativeOrder(
      { ...params.payload, paymentMethod: 'tunai', paymentStatus: 'unpaid' },
      params.onAfterCreate
    );
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const pricing = resolvePromoPricing(selectedItem);
    const currentItem = selectedItem;
    triggerCreativeCheckout({
      title: currentItem.title,
      subtitle: `Jual Desain · ${currentItem.category}`,
      amount: pricing.effectivePrice,
      refPrefix: 'KMD',
      payload: {
        kind: 'jual_desain',
        title: currentItem.title,
        categoryLabel: currentItem.category,
        priceLabel: formatRupiah(pricing.effectivePrice),
        numericPrice: pricing.effectivePrice,
        originalPrice: pricing.hasPromo ? pricing.originalPrice : undefined,
        discountPercent: pricing.hasPromo ? pricing.discountPercent : undefined,
        formats: currentItem.formats,
        customerName: buyerName.trim() || 'Pembeli KamOjek',
        contact: buyerContact.trim() || '-',
        notes: buyerNote.trim(),
        designItemId: currentItem.id,
      },
      onAfterCreate: () => setSelectedItem(null),
    });
  };

  const handleOpenEbookPreview = (ebook: EbookItem) => {
    setPreviewPageIdx(0);
    setPreviewingEbook(ebook);
  };

  const handleOpenEbookBuy = (ebook: EbookItem) => {
    setBuyingEbook(ebook);
    setEbookBuyerNote('');
    if (!ebookBuyerName && user.name) setEbookBuyerName(user.name);
    if (!ebookBuyerContact && user.phone) setEbookBuyerContact(user.phone);
  };

  const handleConfirmEbookPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingEbook) return;
    const pricing = resolvePromoPricing(buyingEbook);
    const currentBook = buyingEbook;
    triggerCreativeCheckout({
      title: currentBook.title,
      subtitle: `Jual Ebook · ${currentBook.category}`,
      amount: pricing.effectivePrice,
      refPrefix: 'KME',
      payload: {
        kind: 'jual_ebook',
        title: currentBook.title,
        categoryLabel: currentBook.category,
        priceLabel: formatRupiah(pricing.effectivePrice),
        numericPrice: pricing.effectivePrice,
        originalPrice: pricing.hasPromo ? pricing.originalPrice : undefined,
        discountPercent: pricing.hasPromo ? pricing.discountPercent : undefined,
        formats: currentBook.formats,
        pageCount: currentBook.pages,
        customerName: ebookBuyerName.trim() || 'Pembeli KamOjek',
        contact: ebookBuyerContact.trim() || '-',
        notes: ebookBuyerNote.trim(),
        ebookId: currentBook.id,
      },
      onAfterCreate: () => setBuyingEbook(null),
    });
  };

  const handleOpenVideoBuy = (video: VideoItem) => {
    setBuyingVideo(video);
    setVideoBuyerNote('');
    if (!videoBuyerName && user.name) setVideoBuyerName(user.name);
    if (!videoBuyerContact && user.phone) setVideoBuyerContact(user.phone);
  };

  const handleConfirmVideoPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingVideo) return;
    const pricing = resolvePromoPricing(buyingVideo);
    const currentVideo = buyingVideo;
    triggerCreativeCheckout({
      title: currentVideo.title,
      subtitle: `Jual Video · ${currentVideo.category}`,
      amount: pricing.effectivePrice,
      refPrefix: 'KMV',
      payload: {
        kind: 'jual_video',
        title: currentVideo.title,
        categoryLabel: currentVideo.category,
        priceLabel: formatRupiah(pricing.effectivePrice),
        numericPrice: pricing.effectivePrice,
        originalPrice: pricing.hasPromo ? pricing.originalPrice : undefined,
        discountPercent: pricing.hasPromo ? pricing.discountPercent : undefined,
        formats: currentVideo.formats,
        duration: currentVideo.duration,
        customerName: videoBuyerName.trim() || 'Pembeli KamOjek',
        contact: videoBuyerContact.trim() || '-',
        notes: videoBuyerNote.trim(),
        videoId: currentVideo.id,
      },
      onAfterCreate: () => setBuyingVideo(null),
    });
  };

  const handleSubmitVideoService = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (vidCustName.trim().length < 2) {
      errs.vidCustName = 'Isi nama pemesan minimal 2 karakter.';
    }
    if (vidBrief.trim().length < 10) {
      errs.vidBrief = 'Jelaskan kebutuhan video minimal 10 karakter.';
    }
    if (!vidDeadline) {
      errs.vidDeadline = 'Pilih tanggal deadline yang diinginkan.';
    } else if (vidDeadline < getTodayIsoDate()) {
      errs.vidDeadline = 'Tanggal deadline tidak boleh di masa lalu.';
    }
    const cleanPhone = vidContact.replace(/[^\d+]/g, '');
    if (cleanPhone.length < 8) {
      errs.vidContact = 'Masukkan nomor WhatsApp/kontak yang valid.';
    }
    setVidFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      onTriggerToast('Lengkapi form terlebih dahulu', 'Periksa kolom yang ditandai merah.');
      return;
    }
    const pkg = selectedVideoServiceObj;
    triggerCreativeCheckout({
      title: `Jasa ${pkg.title}`,
      subtitle: 'Jasa Video KamOjek',
      amount: pkg.priceMin,
      amountNote: 'DP / Estimasi awal simulasi',
      refPrefix: 'KMJV',
      payload: {
        kind: 'jasa_video',
        title: `Jasa ${pkg.title}`,
        categoryLabel: pkg.title,
        priceLabel: `${formatRupiah(pkg.priceMin)} – ${formatRupiah(pkg.priceMax)}`,
        numericPrice: pkg.priceMin,
        customerName: vidCustName.trim(),
        contact: vidContact.trim(),
        deadline: vidDeadline,
        notes: vidBrief.trim(),
        serviceType: pkg.id,
      },
      onAfterCreate: () => {
        setVidBrief('');
        setVidDeadline('');
        setVidFormErrors({});
      },
    });
  };

  const handleSubmitCustomService = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (customerName.trim().length < 2) {
      errs.customerName = 'Isi nama pemesan minimal 2 karakter.';
    }
    if (brief.trim().length < 10) {
      errs.brief = 'Jelaskan kebutuhan desain minimal 10 karakter.';
    }
    if (!deadline) {
      errs.deadline = 'Pilih tanggal deadline yang diinginkan.';
    } else if (deadline < getTodayIsoDate()) {
      errs.deadline = 'Tanggal deadline tidak boleh di masa lalu.';
    }
    const cleanPhone = contact.replace(/[^\d+]/g, '');
    if (cleanPhone.length < 8) {
      errs.contact = 'Masukkan nomor WhatsApp/kontak yang valid.';
    }

    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      onTriggerToast('Lengkapi form terlebih dahulu', 'Periksa kolom yang ditandai merah.');
      return;
    }

    const pkg = selectedServiceObj;
    triggerCreativeCheckout({
      title: `Jasa ${pkg.title}`,
      subtitle: 'Jasa Desain KamOjek',
      amount: pkg.priceMin,
      amountNote: 'DP / Estimasi awal simulasi',
      refPrefix: 'KMJ',
      payload: {
        kind: 'jasa_desain',
        title: `Jasa ${pkg.title}`,
        categoryLabel: pkg.title,
        priceLabel: `${formatRupiah(pkg.priceMin)} – ${formatRupiah(pkg.priceMax)}`,
        numericPrice: pkg.priceMin,
        customerName: customerName.trim(),
        contact: contact.trim(),
        deadline,
        notes: brief.trim(),
        serviceType: pkg.id,
      },
      onAfterCreate: () => {
        setBrief('');
        setDeadline('');
        setFormErrors({});
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-[850] bg-[#141414] text-white flex flex-col overflow-hidden animate-fade-in"
      role="region"
      aria-label="KamOjek Desain"
    >
      {/* COMPACT SINGLE-ROW HEADER */}
      <header className="shrink-0 h-14 px-4 bg-[#141414] border-b border-white/[0.08] flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Kembali ke beranda"
          className="w-11 h-11 -ml-1.5 rounded-full hover:bg-white/[0.08] flex items-center justify-center text-white transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-[17px] font-extrabold tracking-tight text-white truncate leading-tight">
            Desain, Ebook & Video
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('pesanan')}
          className={`h-10 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors tabular-nums ${
            activeTab === 'pesanan'
              ? 'bg-[#E51E2B] text-white'
              : 'bg-[#222222] hover:bg-[#2E2E2E] text-white'
          }`}
        >
          <span>Pesanan</span>
          <span
            className={
              activeTab === 'pesanan'
                ? 'text-white/90'
                : activeOrdersCount > 0
                  ? 'text-[#FF6B74]'
                  : 'text-white/55'
            }
          >
            ({designOrders.length})
          </span>
        </button>
      </header>

      {/* HORIZONTALLY SCROLLABLE 5-TAB BAR */}
      <div className="shrink-0 px-4 pt-3 pb-2 bg-[#141414]">
        <div
          className="max-w-5xl mx-auto flex items-center gap-1 p-1 rounded-2xl bg-[#1F1F1F] overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Menu Desain, Ebook, dan Video"
        >
          {(
            [
              { id: 'jual', label: 'Jual Desain' },
              { id: 'jasa', label: 'Jasa Desain' },
              { id: 'ebook', label: 'Jual Ebook' },
              { id: 'video', label: 'Jual Video' },
              { id: 'jasa_video', label: 'Jasa Video' },
            ] as { id: DesignTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[96px] min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#E51E2B] text-white'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SCROLLABLE MAIN CONTENT */}
      <main className="flex-1 overflow-y-auto px-4 pb-8">
        <div className="max-w-5xl mx-auto space-y-5 pt-2">
          {/* SIMULATION / SAMPLE NOTICE */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#1E1E1E] border border-white/[0.07] text-xs text-white/75 leading-relaxed">
            <Info className="w-4 h-4 text-[#E51E2B] shrink-0 mt-0.5" />
            <p>
              <strong className="text-white font-semibold">Data contoh & simulasi lokal.</strong>{' '}
              Katalog desain, ebook, video, jasa, harga promo coret, pembayaran, dan pengiriman file di halaman ini bersifat contoh (tersimpan lokal di perangkat) dan belum terhubung ke backend atau pembayaran nyata.
            </p>
          </div>

          {/* TAB 1: JUAL DESAIN */}
          {activeTab === 'jual' && (
            <section className="space-y-4">
              {/* Category Filter Bar */}
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label="Filter kategori desain"
              >
                {DESIGN_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'bg-white text-[#141414] border-white'
                          : 'bg-[#1F1F1F] text-white/75 border-white/[0.08] hover:bg-[#2A2A2A] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Quiet count line */}
              <div className="flex items-center justify-between text-xs text-white/55 tabular-nums">
                <span>
                  {filteredCatalog.length} desain contoh · Kategori: {selectedCategory}
                </span>
                <span>Palet hitam–putih–merah</span>
              </div>

              {/* Gallery Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {filteredCatalog.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-[#1C1C1C] border border-white/[0.07] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenBuyModal(item)}
                      className="block w-full aspect-[4/5] bg-[#161616] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E51E2B]"
                      aria-label={`Lihat detail ${item.title}`}
                    >
                      <DesignArtworkPreview item={item} className="w-full h-full" />
                    </button>

                    <div className="p-3.5 flex-1 flex flex-col gap-2">
                      <div className="text-[11px] font-medium text-white/55 truncate">
                        Contoh · {item.category}
                      </div>

                      <h2 className="text-sm font-bold text-white leading-snug line-clamp-2 min-h-[2.45rem]">
                        {item.title}
                      </h2>

                      <div className="text-[11px] text-white/50 truncate">
                        {item.formats.join(' · ')}
                      </div>

                      <div className="mt-auto pt-2 flex flex-col gap-2">
                        <PromoPriceBlock
                          price={item.price}
                          originalPrice={item.originalPrice}
                          promoPrice={item.promoPrice}
                          size="md"
                        />
                        <button
                          type="button"
                          onClick={() => handleOpenBuyModal(item)}
                          className="w-full min-h-[42px] rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-xs font-extrabold whitespace-nowrap transition-colors active:scale-[0.98]"
                        >
                          Beli / Pesan
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* TAB 2: JASA DESAIN */}
          {activeTab === 'jasa' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Service Package Selection */}
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white tracking-tight">
                    Pilih layanan desain
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Kisaran harga di bawah bersifat contoh dan dapat disesuaikan saat konfirmasi.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {visibleServices.map((pkg) => {
                    const active = serviceType === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setServiceType(pkg.id);
                          setFormErrors((prev) => ({ ...prev, serviceType: '' }));
                        }}
                        className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                          active
                            ? 'bg-[#291517] border-[#E51E2B]'
                            : 'bg-[#1C1C1C] border-white/[0.07] hover:bg-[#232323]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-white/55">
                              Contoh · Estimasi {pkg.etaDays}
                            </div>
                            <div className="text-base font-extrabold text-white mt-0.5">
                              {pkg.title}
                            </div>
                          </div>
                          <ServicePromoRange
                            priceMin={pkg.priceMin}
                            priceMax={pkg.priceMax}
                            originalPriceMin={pkg.originalPriceMin}
                            originalPriceMax={pkg.originalPriceMax}
                          />
                        </div>
                        <p className="text-xs text-white/70 mt-2 leading-relaxed">
                          {pkg.description}
                        </p>
                        <div className="text-[11px] text-white/50 mt-2">
                          {pkg.deliverables}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Form */}
              <form
                onSubmit={handleSubmitCustomService}
                noValidate
                className="lg:col-span-7 rounded-2xl bg-[#1C1C1C] border border-white/[0.07] p-5 space-y-4"
              >
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Form pesanan Jasa Desain
                  </h3>
                  <p className="text-xs text-white/55 mt-0.5">
                    Data disimpan lokal di perangkat (simulasi contoh, belum terhubung server).
                  </p>
                </div>

                {/* Nama */}
                <div className="space-y-1.5">
                  <label htmlFor="design-name" className="block text-xs font-semibold text-white/80">
                    Nama lengkap
                  </label>
                  <input
                    id="design-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (formErrors.customerName) {
                        setFormErrors((prev) => ({ ...prev, customerName: '' }));
                      }
                    }}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                  {formErrors.customerName && (
                    <p className="text-xs text-[#FF6B74]">{formErrors.customerName}</p>
                  )}
                </div>

                {/* Pilihan Jasa */}
                <div className="space-y-1.5">
                  <label htmlFor="design-service" className="block text-xs font-semibold text-white/80">
                    Pilihan jasa
                  </label>
                  <select
                    id="design-service"
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    {visibleServices.map((pkg) => (
                      <option key={pkg.id} value={pkg.id} className="bg-[#1C1C1C] text-white">
                        {pkg.title} — {formatRupiah(pkg.priceMin)} s/d {formatRupiah(pkg.priceMax)} (Contoh)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Kebutuhan / Detail */}
                <div className="space-y-1.5">
                  <label htmlFor="design-brief" className="block text-xs font-semibold text-white/80">
                    Kebutuhan / detail pesanan
                  </label>
                  <textarea
                    id="design-brief"
                    rows={4}
                    value={brief}
                    onChange={(e) => {
                      setBrief(e.target.value);
                      if (formErrors.brief) {
                        setFormErrors((prev) => ({ ...prev, brief: '' }));
                      }
                    }}
                    placeholder="Jelaskan konsep, teks yang ingin dimasukkan, ukuran, referensi warna, atau tujuan penggunaan desain..."
                    className="w-full p-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B] resize-none"
                  />
                  {formErrors.brief && (
                    <p className="text-xs text-[#FF6B74]">{formErrors.brief}</p>
                  )}
                </div>

                {/* Deadline + Kontak */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="design-deadline" className="block text-xs font-semibold text-white/80">
                      Deadline (tanggal)
                    </label>
                    <input
                      id="design-deadline"
                      type="date"
                      min={getTodayIsoDate()}
                      value={deadline}
                      onChange={(e) => {
                        setDeadline(e.target.value);
                        if (formErrors.deadline) {
                          setFormErrors((prev) => ({ ...prev, deadline: '' }));
                        }
                      }}
                      className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#E51E2B] [color-scheme:dark]"
                    />
                    {formErrors.deadline && (
                      <p className="text-xs text-[#FF6B74]">{formErrors.deadline}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="design-contact" className="block text-xs font-semibold text-white/80">
                      Kontak / WhatsApp
                    </label>
                    <input
                      id="design-contact"
                      type="tel"
                      value={contact}
                      onChange={(e) => {
                        setContact(e.target.value);
                        if (formErrors.contact) {
                          setFormErrors((prev) => ({ ...prev, contact: '' }));
                        }
                      }}
                      placeholder="Contoh: 081234567890"
                      className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                    />
                    {formErrors.contact && (
                      <p className="text-xs text-[#FF6B74]">{formErrors.contact}</p>
                    )}
                  </div>
                </div>

                {/* Selected package summary line */}
                <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-white/60">Estimasi biaya (contoh)</span>
                    <span className="font-extrabold text-white tabular-nums">
                      {formatRupiah(selectedServiceObj.priceMin)} – {formatRupiah(selectedServiceObj.priceMax)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCreativePaymentMethod('qris')}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                        creativePaymentMethod === 'qris'
                          ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                          : 'bg-[#262626] border-white/[0.08] text-white/75'
                      }`}
                    >
                      QRIS (Simulasi)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreativePaymentMethod('tunai')}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                        creativePaymentMethod === 'tunai'
                          ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                          : 'bg-[#262626] border-white/[0.08] text-white/75'
                      }`}
                    >
                      Tunai / Manual
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[15px] transition-colors active:scale-[0.99]"
                >
                  {creativePaymentMethod === 'qris' ? 'Bayar QRIS (Simulasi) & Kirim' : 'Kirim Pesanan'}
                </button>
              </form>
            </section>
          )}

          {/* TAB 3: JUAL EBOOK */}
          {activeTab === 'ebook' && (
            <section className="space-y-4">
              {/* Category Filter Bar */}
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label="Filter kategori ebook"
              >
                {EBOOK_CATEGORIES.map((cat) => {
                  const active = selectedEbookCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedEbookCategory(cat)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'bg-white text-[#141414] border-white'
                          : 'bg-[#1F1F1F] text-white/75 border-white/[0.08] hover:bg-[#2A2A2A] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-xs text-white/55 tabular-nums">
                <span>
                  {filteredEbooks.length} ebook contoh · Kategori: {selectedEbookCategory}
                </span>
                <span>Format PDF / EPUB (contoh)</span>
              </div>

              {/* Ebook Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {filteredEbooks.map((ebook) => (
                  <article
                    key={ebook.id}
                    className="rounded-2xl bg-[#1C1C1C] border border-white/[0.07] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenEbookPreview(ebook)}
                      className="block w-full aspect-[3/4] bg-[#161616] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E51E2B]"
                      aria-label={`Baca pratinjau ${ebook.title}`}
                    >
                      <EbookCoverPreview ebook={ebook} className="w-full h-full" />
                    </button>

                    <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                      <div className="text-[11px] font-medium text-white/55 truncate">
                        Contoh · {ebook.category}
                      </div>

                      <h2 className="text-sm font-bold text-white leading-snug line-clamp-2 min-h-[2.45rem]">
                        {ebook.title}
                      </h2>

                      <div className="text-[11px] text-white/60 truncate">
                        {ebook.author}
                      </div>

                      <div className="text-[11px] text-white/50 tabular-nums truncate">
                        {ebook.pages} hal · {ebook.formats.join(' / ')}
                      </div>

                      <div className="mt-auto pt-2 flex flex-col gap-2">
                        <PromoPriceBlock
                          price={ebook.price}
                          originalPrice={ebook.originalPrice}
                          promoPrice={ebook.promoPrice}
                          size="md"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEbookPreview(ebook)}
                            className="min-h-[42px] px-2 rounded-xl bg-[#2A2A2A] hover:bg-[#363636] text-white text-xs font-bold whitespace-nowrap transition-colors flex items-center justify-center gap-1"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>Baca</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEbookBuy(ebook)}
                            className="min-h-[42px] px-2 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-xs font-extrabold whitespace-nowrap transition-colors active:scale-[0.98]"
                          >
                            Beli
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* TAB 4: JUAL VIDEO */}
          {activeTab === 'video' && (
            <section className="space-y-4">
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
                role="tablist"
                aria-label="Filter kategori video"
              >
                {VIDEO_CATEGORIES.map((cat) => {
                  const active = selectedVideoCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedVideoCategory(cat)}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'bg-white text-[#141414] border-white'
                          : 'bg-[#1F1F1F] text-white/75 border-white/[0.08] hover:bg-[#2A2A2A] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-xs text-white/55 tabular-nums">
                <span>
                  {filteredVideos.length} video contoh · Kategori: {selectedVideoCategory}
                </span>
                <span>MP4 1080p / 4K (contoh)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredVideos.map((vid) => (
                  <article
                    key={vid.id}
                    className="rounded-2xl bg-[#1C1C1C] border border-white/[0.07] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewingVideo(vid)}
                      className="block w-full aspect-video bg-[#111111] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E51E2B]"
                      aria-label={`Putar pratinjau ${vid.title}`}
                    >
                      <VideoArtworkPreview video={vid} className="w-full h-full" />
                    </button>

                    <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                      <div className="text-[11px] font-medium text-white/55 truncate">
                        Contoh · {vid.category}
                      </div>

                      <h2 className="text-sm font-bold text-white leading-snug line-clamp-2 min-h-[2.45rem]">
                        {vid.title}
                      </h2>

                      <div className="text-[11px] text-white/50 tabular-nums truncate">
                        {vid.resolution} · {vid.duration} · {vid.formats.join('/')}
                      </div>

                      <div className="mt-auto pt-2 flex flex-col gap-2">
                        <PromoPriceBlock
                          price={vid.price}
                          originalPrice={vid.originalPrice}
                          promoPrice={vid.promoPrice}
                          size="md"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewingVideo(vid)}
                            className="min-h-[42px] px-2 rounded-xl bg-[#2A2A2A] hover:bg-[#363636] text-white text-xs font-bold whitespace-nowrap transition-colors flex items-center justify-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5 shrink-0" />
                            <span>Putar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenVideoBuy(vid)}
                            className="min-h-[42px] px-2 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-xs font-extrabold whitespace-nowrap transition-colors active:scale-[0.98]"
                          >
                            Beli
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* TAB 5: JASA VIDEO */}
          {activeTab === 'jasa_video' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white tracking-tight">
                    Pilih layanan jasa video
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Kisaran harga promo di bawah bersifat contoh dan dapat disesuaikan saat konfirmasi.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {visibleVideoServices.map((pkg) => {
                    const active = videoServiceType === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setVideoServiceType(pkg.id);
                          setVidFormErrors((prev) => ({ ...prev, videoServiceType: '' }));
                        }}
                        className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                          active
                            ? 'bg-[#291517] border-[#E51E2B]'
                            : 'bg-[#1C1C1C] border-white/[0.07] hover:bg-[#232323]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-white/55">
                              Contoh · Estimasi {pkg.etaDays}
                            </div>
                            <div className="text-base font-extrabold text-white mt-0.5">
                              {pkg.title}
                            </div>
                          </div>
                          <ServicePromoRange
                            priceMin={pkg.priceMin}
                            priceMax={pkg.priceMax}
                            originalPriceMin={pkg.originalPriceMin}
                            originalPriceMax={pkg.originalPriceMax}
                          />
                        </div>
                        <p className="text-xs text-white/70 mt-2 leading-relaxed">
                          {pkg.description}
                        </p>
                        <div className="text-[11px] text-white/50 mt-2">{pkg.deliverables}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={handleSubmitVideoService}
                noValidate
                className="lg:col-span-7 rounded-2xl bg-[#1C1C1C] border border-white/[0.07] p-5 space-y-4"
              >
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Form pesanan Jasa Video
                  </h3>
                  <p className="text-xs text-white/55 mt-0.5">
                    Data disimpan lokal di perangkat (simulasi contoh, belum terhubung server).
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="video-name" className="block text-xs font-semibold text-white/80">
                    Nama lengkap
                  </label>
                  <input
                    id="video-name"
                    type="text"
                    value={vidCustName}
                    onChange={(e) => {
                      setVidCustName(e.target.value);
                      if (vidFormErrors.vidCustName) {
                        setVidFormErrors((prev) => ({ ...prev, vidCustName: '' }));
                      }
                    }}
                    placeholder="Contoh: Rina Wijaya"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                  {vidFormErrors.vidCustName && (
                    <p className="text-xs text-[#FF6B74]">{vidFormErrors.vidCustName}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="video-service" className="block text-xs font-semibold text-white/80">
                    Pilihan jasa video
                  </label>
                  <select
                    id="video-service"
                    value={videoServiceType}
                    onChange={(e) => setVideoServiceType(e.target.value)}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                  >
                    {visibleVideoServices.map((pkg) => (
                      <option key={pkg.id} value={pkg.id} className="bg-[#1C1C1C] text-white">
                        {pkg.title} — {formatRupiah(pkg.priceMin)} s/d {formatRupiah(pkg.priceMax)} (Contoh)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="video-brief" className="block text-xs font-semibold text-white/80">
                    Kebutuhan / detail pesanan video
                  </label>
                  <textarea
                    id="video-brief"
                    rows={4}
                    value={vidBrief}
                    onChange={(e) => {
                      setVidBrief(e.target.value);
                      if (vidFormErrors.vidBrief) {
                        setVidFormErrors((prev) => ({ ...prev, vidBrief: '' }));
                      }
                    }}
                    placeholder="Jelaskan durasi, rasio (16:9 / 9:16), gaya editing, referensi teks/musik, atau tujuan promosi video..."
                    className="w-full p-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B] resize-none"
                  />
                  {vidFormErrors.vidBrief && (
                    <p className="text-xs text-[#FF6B74]">{vidFormErrors.vidBrief}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="video-deadline" className="block text-xs font-semibold text-white/80">
                      Deadline (tanggal)
                    </label>
                    <input
                      id="video-deadline"
                      type="date"
                      min={getTodayIsoDate()}
                      value={vidDeadline}
                      onChange={(e) => {
                        setVidDeadline(e.target.value);
                        if (vidFormErrors.vidDeadline) {
                          setVidFormErrors((prev) => ({ ...prev, vidDeadline: '' }));
                        }
                      }}
                      className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#E51E2B]"
                    />
                    {vidFormErrors.vidDeadline && (
                      <p className="text-xs text-[#FF6B74]">{vidFormErrors.vidDeadline}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="video-contact" className="block text-xs font-semibold text-white/80">
                      Kontak / WhatsApp
                    </label>
                    <input
                      id="video-contact"
                      type="tel"
                      value={vidContact}
                      onChange={(e) => {
                        setVidContact(e.target.value);
                        if (vidFormErrors.vidContact) {
                          setVidFormErrors((prev) => ({ ...prev, vidContact: '' }));
                        }
                      }}
                      placeholder="Contoh: 0813..."
                      className="w-full min-h-[46px] px-4 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                    />
                    {vidFormErrors.vidContact && (
                      <p className="text-xs text-[#FF6B74]">{vidFormErrors.vidContact}</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-white/60">Estimasi biaya promo (contoh)</span>
                    <span className="font-extrabold text-[#FF6B74] tabular-nums">
                      {formatRupiah(selectedVideoServiceObj.priceMin)} –{' '}
                      {formatRupiah(selectedVideoServiceObj.priceMax)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCreativePaymentMethod('qris')}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                        creativePaymentMethod === 'qris'
                          ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                          : 'bg-[#262626] border-white/[0.08] text-white/75'
                      }`}
                    >
                      QRIS (Simulasi)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreativePaymentMethod('tunai')}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                        creativePaymentMethod === 'tunai'
                          ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                          : 'bg-[#262626] border-white/[0.08] text-white/75'
                      }`}
                    >
                      Tunai / Manual
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[52px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-[15px] transition-colors active:scale-[0.99]"
                >
                  {creativePaymentMethod === 'qris' ? 'Bayar QRIS (Simulasi) & Kirim' : 'Kirim Pesanan'}
                </button>
              </form>
            </section>
          )}

          {/* TAB 6: RIWAYAT PESANAN DESAIN, EBOOK & VIDEO */}
          {activeTab === 'pesanan' && (
            <section className="space-y-3">
              {designOrders.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <Film className="w-10 h-10 text-white/25 mx-auto" />
                  <div>
                    <p className="text-sm font-bold text-white/80">
                      Belum ada pesanan desain, ebook, atau video
                    </p>
                    <p className="text-xs text-white/50 mt-1 max-w-sm mx-auto">
                      Pilih karya di Jual Desain, Ebook, atau Video, maupun kirim kebutuhan di Jasa Desain / Jasa Video.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('jual')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#E51E2B] hover:bg-[#C81823] text-xs font-extrabold text-white"
                    >
                      Jual Desain
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ebook')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#242424] hover:bg-[#303030] text-xs font-bold text-white"
                    >
                      Jual Ebook
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('video')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#242424] hover:bg-[#303030] text-xs font-bold text-white"
                    >
                      Jual Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('jasa_video')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#242424] hover:bg-[#303030] text-xs font-bold text-white"
                    >
                      Jasa Video
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {designOrders.map((order) => (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => setViewingOrderId(order.id)}
                      className="w-full text-left rounded-2xl bg-[#1C1C1C] hover:bg-[#232323] border border-white/[0.07] p-4 space-y-2.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-white/55 tabular-nums truncate">
                          {order.id} · {getOrderKindLabel(order.kind)}
                        </span>
                        <span className={`font-bold shrink-0 ${getStatusColor(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-white truncate">
                            {order.title}
                          </h3>
                          <p className="text-xs text-white/55 mt-0.5 truncate">
                            Contoh · {formatShortDate(order.createdAt)} · {order.customerName}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-white/45 shrink-0" />
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs gap-2">
                        <span className="text-white/50 truncate">
                          {order.paymentStatus === 'paid_simulasi'
                            ? 'QRIS · Lunas (Simulasi)'
                            : order.deadline
                              ? `Deadline: ${order.deadline}`
                              : order.formats?.join(' · ') || 'Simulasi lokal'}
                        </span>
                        <span className="font-extrabold text-white tabular-nums shrink-0">
                          {order.priceLabel}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* MODAL: DETAIL & KONFIRMASI JUAL DESAIN */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[960] bg-black/75 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Konfirmasi pesanan ${selectedItem.title}`}
        >
          <div className="w-full max-w-[540px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-white/55">
                  Data contoh · {selectedItem.category}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  Konfirmasi pesanan desain
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedItem(null)}
                className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchase} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex gap-4 items-start">
                <div className="w-24 aspect-[4/5] rounded-2xl overflow-hidden shrink-0 border border-white/[0.08]">
                  <DesignArtworkPreview item={selectedItem} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <h3 className="text-base font-extrabold text-white leading-snug">
                    {selectedItem.title}
                  </h3>
                  <PromoPriceBlock
                    price={selectedItem.price}
                    originalPrice={selectedItem.originalPrice}
                    promoPrice={selectedItem.promoPrice}
                    size="lg"
                  />
                  <p className="text-xs text-white/65 leading-relaxed">
                    {selectedItem.description}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#242424] p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Format file (contoh)</span>
                  <span className="font-bold text-white">{selectedItem.formats.join(' · ')}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Spesifikasi</span>
                  <span className="font-medium text-white/85 text-right">
                    {selectedItem.resolutionNote}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="buy-name" className="text-xs font-semibold text-white/75">
                    Nama pemesan (opsional)
                  </label>
                  <input
                    id="buy-name"
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Nama Anda"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="buy-contact" className="text-xs font-semibold text-white/75">
                    WhatsApp (opsional)
                  </label>
                  <input
                    id="buy-contact"
                    type="tel"
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="0812..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="buy-note" className="text-xs font-semibold text-white/75">
                  Catatan (opsional)
                </label>
                <input
                  id="buy-note"
                  type="text"
                  value={buyerNote}
                  onChange={(e) => setBuyerNote(e.target.value)}
                  placeholder="Mis. minta ukuran cetak A3 atau latar transparan"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('qris')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'qris'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  QRIS (Simulasi)
                </button>
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('tunai')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'tunai'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  Tunai / Manual
                </button>
              </div>

              <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/40 p-3 text-xs text-white/80 leading-relaxed">
                <strong className="text-white">Simulasi / Contoh:</strong> Pembayaran dan pengiriman file desain belum terhubung ke backend nyata. Pesanan akan disimpan secara lokal di perangkat Anda.
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-sm font-bold text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
                >
                  {creativePaymentMethod === 'qris' ? 'Bayar QRIS (Simulasi)' : 'Buat Pesanan Simulasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETAIL & STATUS PESANAN DESAIN */}
      {viewingOrder && (
        <div
          className="fixed inset-0 z-[970] bg-black/75 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail pesanan ${viewingOrder.id}`}
        >
          <div className="w-full max-w-[480px] max-h-[90dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-white/55 tabular-nums">
                  Kode pesanan · {viewingOrder.id}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  {viewingOrder.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup detail pesanan"
                onClick={() => setViewingOrderId(null)}
                className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Status summary */}
              <div className="rounded-2xl bg-[#242424] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-white/60">Status pesanan (simulasi)</span>
                  <span className={`text-xs font-extrabold ${getStatusColor(viewingOrder.status)}`}>
                    {getStatusLabel(viewingOrder.status)}
                  </span>
                </div>

                {viewingOrder.status !== 'dibatalkan' && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {DESIGN_STATUS_STEPS.map((step, idx) => {
                      const currentIdx = DESIGN_STATUS_STEPS.findIndex(
                        (s) => s.id === viewingOrder.status
                      );
                      const done = idx <= currentIdx;
                      return (
                        <div key={step.id} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              done ? 'bg-[#E51E2B]' : 'bg-white/15'
                            }`}
                          />
                          <div
                            className={`text-[11px] font-semibold truncate ${
                              done ? 'text-white' : 'text-white/40'
                            }`}
                          >
                            {step.shortLabel}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Order info */}
              <div className="rounded-2xl bg-[#222222] divide-y divide-white/[0.06] text-xs">
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55">Jenis</span>
                  <span className="font-semibold text-white">
                    {getOrderKindLabel(viewingOrder.kind)} (Contoh)
                  </span>
                </div>
                {viewingOrder.pageCount && (
                  <div className="flex items-center justify-between px-4 py-3 gap-3">
                    <span className="text-white/55">Jumlah halaman</span>
                    <span className="font-semibold text-white tabular-nums">
                      {viewingOrder.pageCount} halaman (contoh)
                    </span>
                  </div>
                )}
                {viewingOrder.duration && (
                  <div className="flex items-center justify-between px-4 py-3 gap-3">
                    <span className="text-white/55">Durasi (contoh)</span>
                    <span className="font-semibold text-white tabular-nums">
                      {viewingOrder.duration}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55">Biaya / estimasi</span>
                  <div className="text-right">
                    {viewingOrder.originalPrice &&
                      viewingOrder.numericPrice !== undefined &&
                      viewingOrder.originalPrice > viewingOrder.numericPrice && (
                        <div className="text-[11px] text-white/45 line-through tabular-nums">
                          {formatRupiah(viewingOrder.originalPrice)}
                        </div>
                      )}
                    <span className="font-extrabold text-[#FF6B74] tabular-nums">
                      {viewingOrder.priceLabel}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55">Pembayaran</span>
                  <span className="font-semibold text-white">
                    {viewingOrder.paymentStatus === 'paid_simulasi'
                      ? 'QRIS · Lunas (Simulasi)'
                      : viewingOrder.paymentMethod === 'qris'
                        ? 'QRIS (Simulasi)'
                        : 'Tunai / Manual (Simulasi)'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55">Pemesan</span>
                  <span className="font-semibold text-white truncate">{viewingOrder.customerName}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> Kontak
                  </span>
                  <span className="font-semibold text-white tabular-nums">{viewingOrder.contact}</span>
                </div>
                {viewingOrder.deadline && (
                  <div className="flex items-center justify-between px-4 py-3 gap-3">
                    <span className="text-white/55 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Deadline
                    </span>
                    <span className="font-semibold text-white tabular-nums">{viewingOrder.deadline}</span>
                  </div>
                )}
                {viewingOrder.formats && viewingOrder.formats.length > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 gap-3">
                    <span className="text-white/55">Format (contoh)</span>
                    <span className="font-semibold text-white">
                      {viewingOrder.formats.join(' · ')}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="text-white/55 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Dibuat
                  </span>
                  <span className="font-medium text-white/85 tabular-nums">
                    {formatShortDate(viewingOrder.createdAt)}
                  </span>
                </div>
                {viewingOrder.notes && (
                  <div className="px-4 py-3 space-y-1">
                    <span className="text-white/55 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" /> Detail / catatan
                    </span>
                    <p className="text-white/85 leading-relaxed">{viewingOrder.notes}</p>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-white/50 leading-relaxed">
                Catatan: Pembayaran, konfirmasi pesanan, dan pengiriman file belum terhubung backend nyata. Status dapat dimajukan untuk keperluan simulasi/demo.
              </p>

              {/* Actions */}
              {(() => {
                const nextStatus = getNextStatus(viewingOrder.status);
                return (
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => onAdvanceDesignOrderStatus(viewingOrder.id, nextStatus)}
                        className="flex-1 min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          Majukan status (Demo):{' '}
                          {DESIGN_STATUS_STEPS.find((s) => s.id === nextStatus)?.shortLabel}
                        </span>
                      </button>
                    )}
                    {viewingOrder.status !== 'selesai' &&
                      viewingOrder.status !== 'dibatalkan' && (
                        <button
                          type="button"
                          onClick={() => {
                            onCancelDesignOrder(viewingOrder.id);
                          }}
                          className="min-h-[48px] px-4 rounded-2xl bg-[#3A2020] hover:bg-[#4A2828] text-[#FCA5A5] text-sm font-bold transition-colors"
                        >
                          Batalkan
                        </button>
                      )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      {/* MODAL: PRATINJAU / BACA EBOOK CONTOH */}
      {previewingEbook && (
        <div
          className="fixed inset-0 z-[965] bg-black/80 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ebook ${previewingEbook.title}`}
        >
          <div className="w-full max-w-[580px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-white/55">
                  Pratinjau Contoh · {previewingEbook.category}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  {previewingEbook.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup pratinjau"
                onClick={() => setPreviewingEbook(null)}
                className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Top book summary */}
              <div className="flex gap-4 items-start">
                <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 border border-white/[0.08]">
                  <EbookCoverPreview ebook={previewingEbook} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-semibold text-white/80">
                    {previewingEbook.author}
                  </div>
                  <div className="text-[11px] text-white/55 tabular-nums">
                    {previewingEbook.pages} halaman · {previewingEbook.formats.join(' / ')} · Contoh
                  </div>
                  <p className="text-xs text-white/70 leading-relaxed">
                    {previewingEbook.synopsis}
                  </p>
                </div>
              </div>

              {/* Sample page reader sheet */}
              {(() => {
                const pages = previewingEbook.previewPages;
                const safeIdx = Math.min(previewPageIdx, pages.length - 1);
                const page = pages[safeIdx];
                return (
                  <div className="rounded-2xl bg-[#242424] border border-white/[0.07] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-white/55 tabular-nums">
                      <span>{page.pageLabel}</span>
                      <span>
                        {safeIdx + 1} / {pages.length}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white leading-snug">
                      {page.heading}
                    </h3>
                    <div className="space-y-3 text-sm text-white/85 leading-relaxed">
                      {page.paragraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>

                    {pages.length > 1 && (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                        <button
                          type="button"
                          disabled={safeIdx === 0}
                          onClick={() => setPreviewPageIdx((i) => Math.max(0, i - 1))}
                          className="min-h-[40px] px-3 rounded-xl bg-[#2F2F2F] hover:bg-[#3A3A3A] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-white flex items-center gap-1"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Sebelumnya</span>
                        </button>
                        <button
                          type="button"
                          disabled={safeIdx >= pages.length - 1}
                          onClick={() =>
                            setPreviewPageIdx((i) => Math.min(pages.length - 1, i + 1))
                          }
                          className="min-h-[40px] px-3 rounded-xl bg-[#2F2F2F] hover:bg-[#3A3A3A] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-white flex items-center gap-1"
                        >
                          <span>Berikutnya</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              <p className="text-[11px] text-white/50 leading-relaxed">
                Isi di atas adalah cuplikan contoh orisinal untuk pratinjau aplikasi. Pembayaran dan pengiriman file ebook lengkap belum terhubung ke backend nyata.
              </p>
            </div>

            <div className="px-5 py-4 border-t border-white/[0.07] bg-[#161616] flex items-center justify-between gap-3 shrink-0">
              <PromoPriceBlock
                price={previewingEbook.price}
                originalPrice={previewingEbook.originalPrice}
                promoPrice={previewingEbook.promoPrice}
                size="md"
              />
              <button
                type="button"
                onClick={() => {
                  const target = previewingEbook;
                  setPreviewingEbook(null);
                  handleOpenEbookBuy(target);
                }}
                className="min-h-[48px] px-6 rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white whitespace-nowrap transition-colors"
              >
                Beli Ebook (Simulasi)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: KONFIRMASI BELI EBOOK */}
      {buyingEbook && (
        <div
          className="fixed inset-0 z-[965] bg-black/75 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Konfirmasi pembelian ebook ${buyingEbook.title}`}
        >
          <div className="w-full max-w-[540px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-white/55">
                  Data contoh · {buyingEbook.category}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  Konfirmasi pesanan ebook
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setBuyingEbook(null)}
                className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmEbookPurchase}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="flex gap-4 items-start">
                <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden shrink-0 border border-white/[0.08]">
                  <EbookCoverPreview ebook={buyingEbook} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <h3 className="text-base font-extrabold text-white leading-snug">
                    {buyingEbook.title}
                  </h3>
                  <div className="text-xs text-white/60">{buyingEbook.author}</div>
                  <PromoPriceBlock
                    price={buyingEbook.price}
                    originalPrice={buyingEbook.originalPrice}
                    promoPrice={buyingEbook.promoPrice}
                    size="lg"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-[#242424] p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Format file (contoh)</span>
                  <span className="font-bold text-white">{buyingEbook.formats.join(' · ')}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Jumlah halaman</span>
                  <span className="font-medium text-white/85 tabular-nums">
                    {buyingEbook.pages} halaman (contoh)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="ebk-name" className="text-xs font-semibold text-white/75">
                    Nama pembeli (opsional)
                  </label>
                  <input
                    id="ebk-name"
                    type="text"
                    value={ebookBuyerName}
                    onChange={(e) => setEbookBuyerName(e.target.value)}
                    placeholder="Nama Anda"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="ebk-contact" className="text-xs font-semibold text-white/75">
                    WhatsApp / Email (opsional)
                  </label>
                  <input
                    id="ebk-contact"
                    type="text"
                    value={ebookBuyerContact}
                    onChange={(e) => setEbookBuyerContact(e.target.value)}
                    placeholder="0812... atau email"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="ebk-note" className="text-xs font-semibold text-white/75">
                  Catatan (opsional)
                </label>
                <input
                  id="ebk-note"
                  type="text"
                  value={ebookBuyerNote}
                  onChange={(e) => setEbookBuyerNote(e.target.value)}
                  placeholder="Mis. pilih format PDF atau EPUB"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('qris')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'qris'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  QRIS (Simulasi)
                </button>
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('tunai')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'tunai'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  Tunai / Manual
                </button>
              </div>

              <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/40 p-3 text-xs text-white/80 leading-relaxed">
                <strong className="text-white">Simulasi / Contoh:</strong> Pembayaran dan pengiriman file ebook belum terhubung ke backend atau gerbang pembayaran nyata. Pesanan hanya disimpan secara lokal di perangkat Anda.
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBuyingEbook(null)}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-sm font-bold text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
                >
                  {creativePaymentMethod === 'qris' ? 'Bayar QRIS (Simulasi)' : 'Buat Pesanan Simulasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PRATINJAU / PUTAR VIDEO SIMBOLIS */}
      {previewingVideo && (
        <VideoPreviewModal
          video={previewingVideo}
          onClose={() => setPreviewingVideo(null)}
          onBuy={handleOpenVideoBuy}
        />
      )}

      {/* MODAL: KONFIRMASI BELI VIDEO */}
      {buyingVideo && (
        <div
          className="fixed inset-0 z-[965] bg-black/75 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Konfirmasi pembelian video ${buyingVideo.title}`}
        >
          <div className="w-full max-w-[540px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl md:rounded-3xl border-t md:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-white/55">
                  Data contoh · {buyingVideo.category}
                </div>
                <h2 className="text-base font-extrabold text-white truncate">
                  Konfirmasi pesanan video
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setBuyingVideo(null)}
                className="w-10 h-10 rounded-full bg-[#2A2A2A] hover:bg-[#383838] flex items-center justify-center text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmVideoPurchase}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="flex gap-4 items-start">
                <div className="w-32 aspect-video rounded-xl overflow-hidden shrink-0 border border-white/[0.08]">
                  <VideoArtworkPreview video={buyingVideo} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <h3 className="text-base font-extrabold text-white leading-snug">
                    {buyingVideo.title}
                  </h3>
                  <PromoPriceBlock
                    price={buyingVideo.price}
                    originalPrice={buyingVideo.originalPrice}
                    promoPrice={buyingVideo.promoPrice}
                    size="lg"
                  />
                </div>
              </div>

              <p className="text-xs text-white/70 leading-relaxed">{buyingVideo.description}</p>

              <div className="rounded-2xl bg-[#242424] p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Resolusi & durasi (contoh)</span>
                  <span className="font-bold text-white tabular-nums">
                    {buyingVideo.resolution} · {buyingVideo.duration}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/55">Format file (contoh)</span>
                  <span className="font-bold text-white">{buyingVideo.formats.join(' · ')}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.07]">
                  <span className="text-white/65 font-semibold">Total bayar (simulasi)</span>
                  <span className="font-extrabold text-[#FF6B74] tabular-nums">
                    {formatRupiah(resolvePromoPricing(buyingVideo).effectivePrice)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="vid-buy-name" className="text-xs font-semibold text-white/75">
                    Nama pembeli (opsional)
                  </label>
                  <input
                    id="vid-buy-name"
                    type="text"
                    value={videoBuyerName}
                    onChange={(e) => setVideoBuyerName(e.target.value)}
                    placeholder="Nama Anda"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="vid-buy-contact" className="text-xs font-semibold text-white/75">
                    WhatsApp / Email (opsional)
                  </label>
                  <input
                    id="vid-buy-contact"
                    type="text"
                    value={videoBuyerContact}
                    onChange={(e) => setVideoBuyerContact(e.target.value)}
                    placeholder="0813... atau email"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="vid-buy-note" className="text-xs font-semibold text-white/75">
                  Catatan (opsional)
                </label>
                <input
                  id="vid-buy-note"
                  type="text"
                  value={videoBuyerNote}
                  onChange={(e) => setVideoBuyerNote(e.target.value)}
                  placeholder="Mis. minta rasio 9:16 untuk Reels"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('qris')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'qris'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  QRIS (Simulasi)
                </button>
                <button
                  type="button"
                  onClick={() => setCreativePaymentMethod('tunai')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                    creativePaymentMethod === 'tunai'
                      ? 'bg-[#2E1417] border-[#E51E2B] text-white'
                      : 'bg-[#262626] border-white/[0.08] text-white/75'
                  }`}
                >
                  Tunai / Manual
                </button>
              </div>

              <div className="rounded-xl bg-[#2A1719] border border-[#E51E2B]/40 p-3 text-xs text-white/80 leading-relaxed">
                <strong className="text-white">Simulasi / Contoh:</strong> Pembayaran dan pengiriman file video belum terhubung ke backend nyata. Pesanan disimpan lokal dengan kode <strong className="text-white">KMV-...</strong>.
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBuyingVideo(null)}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#2A2A2A] hover:bg-[#353535] text-sm font-bold text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors active:scale-[0.99]"
                >
                  {creativePaymentMethod === 'qris' ? 'Bayar QRIS (Simulasi)' : 'Buat Pesanan Simulasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SIMULASI BAYAR QRIS (DESAIN / EBOOK / VIDEO / JASA) */}
      <QrisPaymentModal
        open={Boolean(pendingQrisCheckout)}
        title={pendingQrisCheckout?.title || 'KamOjek Desain'}
        subtitle={pendingQrisCheckout?.subtitle}
        amount={pendingQrisCheckout?.amount || 0}
        amountNote={pendingQrisCheckout?.amountNote}
        referenceCode={pendingQrisCheckout?.referenceCode || 'KMD-SIM'}
        allowSwitchToCash
        cashButtonLabel="Ganti ke Tunai"
        onConfirmPaid={() => {
          if (!pendingQrisCheckout) return;
          const current = pendingQrisCheckout;
          setPendingQrisCheckout(null);
          finalizeCreativeOrder(current.payload, current.onAfterCreate);
          onTriggerToast('QRIS Simulasi berhasil', `${current.title} ditandai lunas (simulasi).`);
        }}
        onSwitchToCash={() => {
          if (!pendingQrisCheckout) return;
          const current = pendingQrisCheckout;
          setPendingQrisCheckout(null);
          setCreativePaymentMethod('tunai');
          finalizeCreativeOrder(
            { ...current.payload, paymentMethod: 'tunai', paymentStatus: 'unpaid' },
            current.onAfterCreate
          );
          onTriggerToast('Beralih ke Tunai', `${current.title} dicatat dengan metode Tunai.`);
        }}
        onCancel={() => setPendingQrisCheckout(null)}
      />
    </div>
  );
}
